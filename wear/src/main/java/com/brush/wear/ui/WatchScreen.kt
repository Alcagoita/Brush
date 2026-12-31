/**
 * WatchScreen.kt — the watch companion (KAN-661).
 *
 * One task fills the face. What can be solved right now comes first, on amber,
 * then what is close, both with the place and its distance. Crown or a swipe up
 * and down moves between tasks, a swipe to the right paints the task away, and
 * a swipe to the left or a tap on the count opens the full list. With nothing
 * waiting, the list is the face. A tap on a task opens it: the things on its
 * list, or what can be done with it (KAN-710).
 */

package com.brush.wear.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.ScrollAxisRange
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.scrollBy
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.verticalScrollAxisRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material.Text
import com.brush.sync.WatchNewTask
import com.brush.wear.ConnectivityRepository
import com.brush.wear.MarkDoneClient
import com.brush.wear.R
import com.brush.wear.TaskRepository
import com.brush.wear.WatchTask
import kotlin.math.abs
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** The left edge leaves the screen, as everywhere on the watch, so painting never starts there. */
internal const val EDGE = 0.14f
/** How far a swipe goes, in shares of the screen, before the list opens or closes. */
private const val LIST_SWIPE = 0.2f
private const val MAX_FONT_SCALE = 1.3f
internal const val LARGE_TEXT = 1.1f

@Composable
fun WatchScreen(openedAt: Long, onLeave: () -> Unit) {
    val owner by TaskRepository.owner.collectAsState()
    val connected by ConnectivityRepository.phoneConnected.collectAsState()
    val density = LocalDensity.current
    BrushWearTheme {
        // Past this, a word no longer fits a round screen.
        CompositionLocalProvider(
            LocalDensity provides Density(density.density, density.fontScale.coerceAtMost(MAX_FONT_SCALE)),
        ) {
            Box(Modifier.fillMaxSize().background(Palette.bg)) {
                when (val uid = owner) {
                    null -> Unit // Not read yet: saying anything here could be wrong.
                    // Without the phone there is no telling whether anyone is signed in.
                    "" -> Message(stringResource(if (connected) R.string.signed_out else R.string.phone_away), 14.5f, FontWeight.Normal, onLeave)
                    else -> key(uid) { Tasks(openedAt, onLeave) }
                }
            }
        }
    }
}

/** A whole face with only words on it. */
@Composable
private fun Message(text: String, size: Float, weight: FontWeight, onLeave: () -> Unit) {
    Box(Modifier.fillMaxSize().swipeAway(onLeave), contentAlignment = Alignment.Center) {
        Text(text, Modifier.padding(horizontal = 30.dp), style = words(size, weight, Palette.text))
    }
}

/** A swipe to the right, from anywhere, for the screens where nothing is painted. */
internal fun Modifier.swipeAway(onLeave: () -> Unit) = pointerInput(Unit) {
    var moved = 0f
    detectHorizontalDragGestures(
        onDragStart = { moved = 0f },
        onDragEnd = { if (moved > size.width * 0.25f) onLeave() },
    ) { _, by -> moved += by }
}

@Composable
private fun Tasks(openedAt: Long, onLeave: () -> Unit) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val tasks = TaskRepository.tasks.collectAsState()
    val phoneConnected = ConnectivityRepository.phoneConnected.collectAsState()
    val connected by phoneConnected
    val faces = remember { Faces(tasks, phoneConnected) }
    var showList by remember { mutableStateOf(false) }
    var picking by remember { mutableStateOf(false) }
    // Quick tasks added since the ring opened.
    val added = remember { mutableStateMapOf<String, WatchNewTask>() }
    var fromList by remember { mutableStateOf(false) }
    var hint by remember { mutableStateOf(!MarkDoneClient.hasBrushed(context)) }
    val paint = remember { Animatable(0f) }
    val slide = remember { Animatable(0f) }
    // 0 is the task, 1 the list. The two sit side by side and move as one.
    val aside = remember { Animatable(0f) }
    // 1 is the ring of quick tasks, one more screen to the right.
    val ring = remember { Animatable(0f) }
    // One task opened, on a screen of its own. 1 is that screen.
    val things = remember { Animatable(0f) }
    var inThings by remember { mutableStateOf(false) }
    // Kept while the screen leaves, so it doesn't empty on the way out.
    var thingsId by remember { mutableStateOf<String?>(null) }
    var paintedBefore by remember { mutableStateOf(emptySet<String>()) }
    var hadList by remember { mutableStateOf(false) }
    // "Delete this task?", over the opened task.
    var asking by remember { mutableStateOf(false) }
    // Counts the tasks opened, so each one starts at the top.
    var visits by remember { mutableIntStateOf(0) }
    val thingsInView by remember { derivedStateOf { things.value > 0f } }
    // Counts the rings opened, so each one starts from the beginning.
    var opened by remember { mutableIntStateOf(0) }
    val ringInView by remember { derivedStateOf { ring.value > 0f } }

    fun dragAside(to: Float) { scope.launch { aside.snapTo(to.coerceIn(0f, 1f)) } }

    fun showList(show: Boolean) {
        showList = show
        scope.launch { aside.animateTo(if (show) 1f else 0f, tween(240)) }
    }

    fun pick() {
        added.clear()
        fromList = showList
        picking = true
        scope.launch { ring.animateTo(1f, tween(240)) }
    }

    fun closeRing() {
        picking = false
        MarkDoneClient.sendTasks(context)
        scope.launch {
            ring.animateTo(0f, tween(240))
            added.clear()
            opened++
        }
    }

    // Behind the ring, ready before it moves away: the task just added, or the list it came from.
    LaunchedEffect(picking, added.size) {
        if (!picking) return@LaunchedEffect
        faces.keptId = null
        val last = added.values.maxByOrNull { it.at }
        if (last != null) {
            faces.painted = null
            faces.currentId = last.id
            paint.snapTo(0f)
        }
        showList = last == null && fromList
        aside.snapTo(if (showList) 1f else 0f)
    }

    fun leave() {
        faces.leavePainted()
        scope.launch {
            paint.snapTo(0f)
            slide.snapTo(1f)
            slide.animateTo(0f, tween(280))
        }
    }

    fun go(step: Int) {
        if (faces.painted != null) { leave(); return }
        if (!faces.move(step)) return
        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        scope.launch {
            paint.snapTo(0f)
            slide.snapTo(step.toFloat())
            slide.animateTo(0f, tween(280))
        }
    }

    fun brush() {
        val target = faces.task ?: return
        if (faces.painted != null) return
        faces.keptId = null
        // Saved on the watch before anything says so. If that fails, the stroke goes back.
        val brush = MarkDoneClient.send(context, target)
        if (brush != null) {
            faces.now = brush.at
            faces.painted = Painted(target, brush)
            hint = false
            haptics.performHapticFeedback(HapticFeedbackType.LongPress)
        }
        scope.launch { paint.animateTo(if (brush == null) 0f else 1f, tween(260)) }
    }

    fun openThings() {
        val task = faces.task?.takeIf { faces.painted == null } ?: return
        faces.currentId = task.id
        faces.keptId = null
        thingsId = task.id
        paintedBefore = task.list.filter { it.painted }.mapTo(mutableSetOf()) { it.id }
        hadList = task.list.isNotEmpty()
        asking = false
        visits++
        inThings = true
        TaskRepository.opened(task.id)
        scope.launch {
            // Drawing it for the first time can take longer than the slide, and it would
            // just be there. So it is drawn beside the screen first, then it moves in.
            repeat(2) { withFrameNanos {} }
            if (inThings) things.animateTo(1f, tween(300))
        }
    }

    fun closeThings() {
        inThings = false
        scope.launch { things.animateTo(0f, tween(240)) }
    }

    /** Leaving decides, by the phone's rules: everything painted, the task is done. */
    fun leaveThings() {
        closeThings()
        val task = tasks.value.find { it.id == thingsId && !it.done } ?: return
        faces.currentId = task.id
        when (leaving(task.list, paintedBefore)) {
            Leaving.DONE -> brush()
            Leaving.KEPT -> faces.keptId = task.id
            Leaving.NOTHING -> Unit
        }
    }

    fun deleteTask() {
        val id = thingsId ?: return
        val next = faces.open.let { open -> afterLeaving(open, open.indexOfFirst { it.id == id }) }
        asking = false
        if (!MarkDoneClient.delete(context, id)) return
        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
        faces.currentId = next
        closeThings()
    }

    fun takeBack() {
        val done = faces.painted ?: return
        if (!MarkDoneClient.takeBack(context, done.brush)) { leave(); return }
        faces.currentId = done.task.id
        faces.painted = null
        scope.launch { paint.animateTo(0f, tween(260)) }
    }

    /** From the list. The task goes back among the ones waiting, and the list stays where it is. */
    fun bringBack(row: WatchTask): Boolean {
        val brush = row.brush ?: return false
        // With nothing waiting the list is the face, and the task that comes back would take its place.
        val alone = faces.task == null
        if (alone) showList = true
        if (!MarkDoneClient.takeBack(context, brush)) {
            if (alone) showList = false
            return false
        }
        if (faces.painted?.brush == brush) faces.painted = null
        faces.currentId = row.id
        scope.launch {
            paint.snapTo(0f)
            if (alone) aside.snapTo(1f)
        }
        return true
    }

    LaunchedEffect(faces.painted) {
        if (faces.painted != null) {
            delay(MarkDoneClient.undoMs(context))
            leave()
        }
    }

    LaunchedEffect(openedAt) {
        // The app closed, or the wrist went down, with everything on a list painted: its task is done now.
        val finished = TaskRepository.finished()
        // Nobody should raise the wrist to that question.
        asking = false
        // Any other list open stays open each time the wrist comes up: there is still shopping to do.
        if (!inThings || !hadList || finished != null) {
            showList = false
            picking = false
            inThings = false
            MarkDoneClient.sendTasks(context)
            ring.snapTo(0f)
            things.snapTo(0f)
            added.clear()
            opened++
            aside.snapTo(0f)
            faces.keptId = null
            if (faces.painted == null) faces.currentId = finished?.id
            if (finished != null) brush()
        }
        while (true) {
            faces.now = System.currentTimeMillis()
            delay(30_000)
        }
    }

    // Said for as long as a painted task can be taken back.
    LaunchedEffect(faces.keptId) {
        if (faces.keptId != null) {
            delay(MarkDoneClient.undoMs(context))
            faces.keptId = null
        }
    }

    // Brushed or deleted on the phone, or its list taken away or added, while it is open here.
    val thingsTask = tasks.value.find { it.id == thingsId }
    val isGone = thingsTask == null || thingsTask.done || thingsTask.list.isNotEmpty() != hadList
    LaunchedEffect(inThings, isGone) { if (inThings && isGone) closeThings() }

    BackHandler(enabled = inThings) { if (asking) asking = false else leaveThings() }
    BackHandler(enabled = showList && !picking) { showList(false) }
    BackHandler(enabled = picking) { closeRing() }

    Box(Modifier.fillMaxSize().graphicsLayer { translationX = -(ring.value + things.value) * size.width }.silentIf(picking || inThings)) {
        val waiting = faces.waiting
        val index = faces.index
        val painted = faces.painted
        val task = faces.task
        if (task == null) {
            Box(Modifier.fillMaxSize().swipeAway(onLeave)) {
                TaskList(emptyList(), faces.brushed, faces.now, connected, active = !picking,
                    onQuickTask = ::pick, onOpen = {}, onUndo = ::bringBack)
            }
            return@Box
        }
        val near = task.isNear(faces.now, connected)
        BoxWithConstraints(
            Modifier
                .fillMaxSize()
                .turning(active = !showList && !picking && !inThings, onTurn = ::go)
                .semantics {
                    if (showList) return@semantics
                    verticalScrollAxisRange = ScrollAxisRange({ index.toFloat() }, { (faces.open.size - 1).toFloat() })
                    scrollBy { _, y -> go(if (y > 0) 1 else -1); true }
                }
                .painting(
                    canPaint = painted == null,
                    onTouch = { if (faces.painted == null) faces.currentId = faces.task?.id },
                    onPaint = { scope.launch { paint.snapTo(it) } },
                    onRelease = { far -> if (far) brush() else scope.launch { paint.animateTo(0f, tween(260)) } },
                    onTurn = ::go,
                    onAside = ::dragAside,
                    onAsideEnd = { far -> showList(far) },
                    onLeave = onLeave,
                ),
        ) {
            val unit = maxWidth.value
            val kept = faces.kept
            // A task with a list says nothing about brushing.
            val showHint = hint && task.list.isEmpty()
            Box(
                Modifier.fillMaxSize().graphicsLayer { translationX = -aside.value * size.width }
                    .background(if (near) Palette.nearTint else Palette.bg)
                    .silentIf(showList),
            ) {
                TaskFace(
                    task = task,
                    count = waiting.size,
                    index = index,
                    near = near,
                    close = task.isClose(faces.now, connected),
                    away = !connected,
                    done = painted != null,
                    paint = { paint.value },
                    slide = { slide.value },
                    layout = layoutFor(unit, LocalDensity.current.fontScale > LARGE_TEXT,
                        notice = !connected && (painted != null || index == 0), painted = painted != null, hint = showHint),
                    unit = unit,
                    hint = showHint,
                    kept = kept,
                    onBrush = ::brush,
                    onUndo = ::takeBack,
                    onList = { showList(true) },
                    onOpen = ::openThings,
                )
            }
        }
        // Always there, one screen to the right, so the first swipe has nothing to wait for.
        // The finger is followed out here: inside, its position would move along with the list.
        Box(
            Modifier.fillMaxSize().then(
                if (!showList) Modifier
                else Modifier.draggedBack(onDrag = { dragAside(1f - it) }, onEnd = { far -> showList(!far) }),
            ),
        ) {
            Box(
                Modifier.fillMaxSize().graphicsLayer { translationX = (1f - aside.value) * size.width }
                    .background(Palette.bg).silentIf(!showList),
            ) {
                TaskList(waiting, faces.brushed, faces.now, connected, active = showList && !picking,
                    onQuickTask = ::pick,
                    onOpen = { picked ->
                        faces.painted = null
                        faces.currentId = picked.id
                        scope.launch { paint.snapTo(0f) }
                        showList(false)
                    },
                    onUndo = ::bringBack)
            }
        }
    }

    if (inThings || thingsInView) {
        // As with the full list, the finger is followed out here. Only from the edge: elsewhere a swipe paints.
        Box(
            Modifier.fillMaxSize().then(
                if (!inThings) Modifier
                else Modifier.draggedFromEdge(
                    onDrag = { if (!asking) scope.launch { things.snapTo((1f - it).coerceIn(0f, 1f)) } },
                    onEnd = { far -> if (asking) { if (far) asking = false } else if (far) leaveThings() else scope.launch { things.animateTo(1f, tween(240)) } },
                ),
            ),
        ) {
            Box(
                Modifier.fillMaxSize().graphicsLayer { translationX = (1f - things.value) * size.width }
                    .background(Palette.bg).silentIf(!inThings),
            ) {
                if (thingsTask != null) key(visits) {
                    // Under the question it keeps its place.
                    Box(Modifier.fillMaxSize().silentIf(asking)) {
                        if (hadList) ThingList(thingsTask, active = inThings && !asking, onDelete = { asking = true }) { line, to ->
                            MarkDoneClient.paint(context, thingsTask.id, line, to)
                        } else TaskActions(thingsTask, active = inThings && !asking,
                            onBrush = { closeThings(); brush() }, onDelete = { asking = true })
                    }
                    if (asking) DeleteQuestion(thingsTask, active = inThings, onDelete = ::deleteTask, onCancel = { asking = false })
                }
            }
        }
    }

    // Ready as soon as its button can be touched, so the first slide has nothing to wait for.
    if (!picking && !ringInView && !showList && faces.task != null) return
    // As with the list, the finger is followed out here, not inside what moves.
    Box(
        Modifier.fillMaxSize().then(
            if (!picking) Modifier
            else Modifier.draggedBack(
                onDrag = { scope.launch { ring.snapTo((1f - it).coerceIn(0f, 1f)) } },
                onEnd = { far -> if (far) closeRing() else scope.launch { ring.animateTo(1f, tween(240)) } },
            ),
        ),
    ) {
        Box(Modifier.fillMaxSize().graphicsLayer { translationX = (1f - ring.value) * size.width }.silentIf(!picking)) {
            key(opened) { QuickTask(faces.kinds, added, connected, active = picking) }
        }
    }
}

/** Off the screen, a view is not read out either. */
private fun Modifier.silentIf(hidden: Boolean) = if (hidden) clearAndSetSemantics {} else this

/** Follows a finger to the right, as a share of the screen. */
private fun Modifier.draggedBack(onDrag: (Float) -> Unit, onEnd: (Boolean) -> Unit) = pointerInput(Unit) {
    var moved = 0f
    detectHorizontalDragGestures(
        onDragStart = { moved = 0f },
        onDragEnd = { onEnd(moved > size.width * LIST_SWIPE) },
        onDragCancel = { onEnd(false) },
    ) { _, by ->
        moved += by
        onDrag(moved / size.width)
    }
}

/** As [draggedBack], for a finger that starts at the left edge. */
private fun Modifier.draggedFromEdge(onDrag: (Float) -> Unit, onEnd: (Boolean) -> Unit) = pointerInput(Unit) {
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false)
        if (down.position.x >= size.width * EDGE) return@awaitEachGesture
        val start = awaitHorizontalTouchSlopOrCancellation(down.id) { change, over -> if (over > 0) change.consume() }
            ?: return@awaitEachGesture
        var moved = start.position.x - down.position.x
        val let = horizontalDrag(start.id) {
            moved = it.position.x - down.position.x
            onDrag(moved / size.width)
            it.consume()
        }
        onEnd(let && moved > size.width * LIST_SWIPE)
    }
}

/** The crown. One notch, one task, however fast it is turned. */
@Composable
private fun Modifier.turning(active: Boolean, onTurn: (Int) -> Unit): Modifier {
    val focus = remember { FocusRequester() }
    val turn by rememberUpdatedState(onTurn)
    val notch = with(LocalDensity.current) { 32.dp.toPx() }
    val moved = remember { floatArrayOf(0f) }
    val last = remember { longArrayOf(0L) }
    LaunchedEffect(active) { if (active) focus.requestFocus() }
    return onRotaryScrollEvent {
        if (it.uptimeMillis - last[0] > 200) {
            moved[0] += it.verticalScrollPixels
            if (abs(moved[0]) >= notch) {
                turn(if (moved[0] > 0) 1 else -1)
                moved[0] = 0f
                last[0] = it.uptimeMillis
            }
        }
        true
    }.focusRequester(focus).focusable()
}

private enum class Drag { NONE, PAINT, TURN, LIST, EDGE }

/** Right paints, left opens the list, up and down moves between tasks, right from the left edge leaves. */
@Composable
private fun Modifier.painting(
    canPaint: Boolean,
    onTouch: () -> Unit,
    onPaint: (Float) -> Unit,
    onRelease: (Boolean) -> Unit,
    onTurn: (Int) -> Unit,
    onAside: (Float) -> Unit,
    onAsideEnd: (Boolean) -> Unit,
    onLeave: () -> Unit,
): Modifier {
    val allowed by rememberUpdatedState(canPaint)
    val touch by rememberUpdatedState(onTouch)
    val paint by rememberUpdatedState(onPaint)
    val release by rememberUpdatedState(onRelease)
    val turn by rememberUpdatedState(onTurn)
    val aside by rememberUpdatedState(onAside)
    val asideEnd by rememberUpdatedState(onAsideEnd)
    val leave by rememberUpdatedState(onLeave)
    return pointerInput(Unit) {
        awaitEachGesture {
            val down = awaitFirstDown(requireUnconsumed = false)
            touch()
            var drag = Drag.NONE
            var turned = false
            var cancelled = false
            var at = down.position
            while (true) {
                val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                // The system took the gesture over: not the user letting go.
                if (!change.pressed && change.isConsumed) { cancelled = true; break }
                at = change.position
                val moved = at - down.position
                if (drag == Drag.NONE && moved.getDistance() > viewConfiguration.touchSlop) {
                    drag = when {
                        abs(moved.y) > abs(moved.x) -> Drag.TURN
                        moved.x < 0 -> Drag.LIST
                        down.position.x < size.width * EDGE -> Drag.EDGE
                        allowed -> Drag.PAINT
                        else -> Drag.NONE
                    }
                }
                if (drag == Drag.PAINT) paint((at.x / size.width * 0.9f).coerceIn(0f, 1f))
                if (drag == Drag.LIST) aside(-moved.x / size.width)
                if (drag == Drag.TURN && !turned && abs(moved.y) > size.height * 0.15f) {
                    turned = true
                    turn(if (moved.y < 0) 1 else -1)
                }
                // Taking the movement keeps a button under the finger from counting it as a tap.
                if (drag != Drag.NONE && change.positionChange() != Offset.Zero) change.consume()
                if (!change.pressed) {
                    if (drag != Drag.NONE) change.consume()
                    break
                }
            }
            val across = (at.x - down.position.x) / size.width
            if (drag == Drag.PAINT) release(!cancelled && (across >= 0.5f || at.x > size.width * 0.85f))
            if (drag == Drag.LIST) asideEnd(!cancelled && across < -LIST_SWIPE)
            if (drag == Drag.EDGE && !cancelled && across > 0.25f) leave()
        }
    }
}

/** Scrolls a list with the crown. */
@Composable
internal fun Modifier.scrolledByCrown(active: Boolean, scrollBy: suspend (Float) -> Unit): Modifier {
    val focus = remember { FocusRequester() }
    val scope = rememberCoroutineScope()
    LaunchedEffect(active) { if (active) focus.requestFocus() }
    return onRotaryScrollEvent {
        scope.launch { scrollBy(it.verticalScrollPixels) }
        true
    }.focusRequester(focus).focusable()
}
