/**
 * WatchScreen.kt — the watch companion (KAN-661).
 *
 * One task fills the face. What can be solved right now comes first, on amber,
 * with the place's name. Crown or a swipe up and down moves between tasks,
 * a swipe to the right paints the task away, and the count opens the full list.
 */

package com.brush.wear.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.ScrollAxisRange
import androidx.compose.ui.semantics.scrollBy
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.verticalScrollAxisRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material.Text
import com.brush.sync.WatchBrush
import com.brush.wear.ConnectivityRepository
import com.brush.wear.MarkDoneClient
import com.brush.wear.R
import com.brush.wear.TaskRepository
import com.brush.wear.WatchTask
import kotlin.math.abs
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** The left edge leaves the screen, as everywhere on the watch, so painting never starts there. */
private const val EDGE = 0.14f
private const val MAX_FONT_SCALE = 1.3f
private const val LARGE_TEXT = 1.1f

@Composable
fun WatchScreen(openedAt: Long, onLeave: () -> Unit) {
    val owner by TaskRepository.owner.collectAsState()
    val density = LocalDensity.current
    BrushWearTheme {
        // Past this, a word no longer fits a round screen.
        CompositionLocalProvider(
            LocalDensity provides Density(density.density, density.fontScale.coerceAtMost(MAX_FONT_SCALE)),
        ) {
            Box(Modifier.fillMaxSize().background(Palette.bg)) {
                when (val uid = owner) {
                    null -> Unit // Not read yet: saying anything here could be wrong.
                    "" -> Message(stringResource(R.string.signed_out), 14.5f, FontWeight.Normal, onLeave)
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
        Text(
            text, Modifier.padding(horizontal = 30.dp), color = Palette.text, textAlign = TextAlign.Center,
            style = TextStyle(fontWeight = weight, fontSize = size.sp, lineHeight = (size * 1.3f).sp, lineBreak = LineBreak.Heading),
        )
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

private class Painted(val task: WatchTask, val brush: WatchBrush)

@Composable
private fun Tasks(openedAt: Long, onLeave: () -> Unit) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val tasks by TaskRepository.tasks.collectAsState()
    val connected by ConnectivityRepository.phoneConnected.collectAsState()

    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    // Null until the user touches the screen: what is close by may still arrive and go first.
    var currentId by remember { mutableStateOf<String?>(null) }
    var painted by remember { mutableStateOf<Painted?>(null) }
    var showList by remember { mutableStateOf(false) }
    val paint = remember { Animatable(0f) }
    val slide = remember { Animatable(0f) }

    LaunchedEffect(openedAt) {
        showList = false
        if (painted == null) currentId = null
        while (true) {
            now = System.currentTimeMillis()
            delay(30_000)
        }
    }

    val open = remember(tasks, painted, now, connected) {
        openTasks(tasks, painted?.task?.id, now, connected)
    }
    val index = open.indexOfFirst { it.id == (painted?.task?.id ?: currentId) }.coerceAtLeast(0)
    // Another device can take the painted one off the list. It still leaves in its own time.
    val task = painted?.task ?: open.getOrNull(index)

    fun leave() {
        currentId = afterLeaving(open, index)
        painted = null
        scope.launch {
            paint.snapTo(0f)
            slide.snapTo(1f)
            slide.animateTo(0f, tween(280))
        }
    }

    fun go(step: Int) {
        if (painted != null) { leave(); return }
        val next = open.getOrNull(index + step) ?: return
        currentId = next.id
        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        scope.launch {
            paint.snapTo(0f)
            slide.snapTo(step.toFloat())
            slide.animateTo(0f, tween(280))
        }
    }

    fun brush() {
        val target = task ?: return
        if (painted != null) return
        // Saved on the watch before anything says so. If that fails, the stroke goes back.
        val brush = MarkDoneClient.send(context, target)
        if (brush != null) {
            painted = Painted(target, brush)
            haptics.performHapticFeedback(HapticFeedbackType.LongPress)
        }
        scope.launch { paint.animateTo(if (brush == null) 0f else 1f, tween(260)) }
    }

    fun takeBack() {
        val done = painted ?: return
        if (!MarkDoneClient.takeBack(context, done.brush)) { leave(); return }
        currentId = done.task.id
        painted = null
        scope.launch { paint.animateTo(0f, tween(260)) }
    }

    val leaveNow by rememberUpdatedState(::leave)
    LaunchedEffect(painted) {
        if (painted != null) {
            delay(MarkDoneClient.undoMs(context))
            leaveNow()
        }
    }

    BackHandler(enabled = showList) { showList = false }

    if (task == null) {
        Message(stringResource(R.string.empty), 20f, FontWeight.SemiBold, onLeave)
        return
    }
    if (showList) {
        TaskList(open, now, connected, onBack = { showList = false }) { picked ->
            currentId = picked.id
            showList = false
        }
        return
    }

    val near = task.isNear(now, connected)
    BoxWithConstraints(
        Modifier
            .fillMaxSize()
            .background(if (near) Palette.nearTint else Palette.bg)
            .turning(onTurn = ::go)
            .semantics {
                verticalScrollAxisRange = ScrollAxisRange({ index.toFloat() }, { (open.size - 1).toFloat() })
                scrollBy { _, y -> go(if (y > 0) 1 else -1); true }
            }
            .painting(
                canPaint = painted == null,
                onTouch = { if (painted == null) currentId = task.id },
                onPaint = { scope.launch { paint.snapTo(it) } },
                onRelease = { far -> if (far) brush() else scope.launch { paint.animateTo(0f, tween(260)) } },
                onTurn = ::go,
                onLeave = onLeave,
            ),
    ) {
        TaskFace(
            task = task,
            count = open.size,
            index = index,
            near = near,
            away = !connected,
            done = painted != null,
            paint = { paint.value },
            slide = { slide.value },
            layout = layoutFor(maxWidth.value, LocalDensity.current.fontScale > LARGE_TEXT,
                notice = !connected && (painted != null || index == 0), painted = painted != null),
            unit = maxWidth.value,
            onCircle = { if (painted == null) brush() else takeBack() },
            onList = { if (painted == null) showList = true },
        )
    }
}

/** The crown. One notch, one task, however fast it is turned. */
@Composable
private fun Modifier.turning(onTurn: (Int) -> Unit): Modifier {
    val focus = remember { FocusRequester() }
    val turn by rememberUpdatedState(onTurn)
    val notch = with(LocalDensity.current) { 32.dp.toPx() }
    val moved = remember { floatArrayOf(0f) }
    val last = remember { longArrayOf(0L) }
    LaunchedEffect(Unit) { focus.requestFocus() }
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

private enum class Drag { NONE, PAINT, TURN, EDGE }

/** Right paints, up and down moves between tasks, right from the left edge leaves. */
@Composable
private fun Modifier.painting(
    canPaint: Boolean,
    onTouch: () -> Unit,
    onPaint: (Float) -> Unit,
    onRelease: (Boolean) -> Unit,
    onTurn: (Int) -> Unit,
    onLeave: () -> Unit,
): Modifier {
    val allowed by rememberUpdatedState(canPaint)
    val touch by rememberUpdatedState(onTouch)
    val paint by rememberUpdatedState(onPaint)
    val release by rememberUpdatedState(onRelease)
    val turn by rememberUpdatedState(onTurn)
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
                        moved.x < 0 -> Drag.NONE
                        down.position.x < size.width * EDGE -> Drag.EDGE
                        allowed -> Drag.PAINT
                        else -> Drag.NONE
                    }
                }
                if (drag == Drag.PAINT) paint((at.x / size.width * 0.9f).coerceIn(0f, 1f))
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
            if (drag == Drag.EDGE && !cancelled && across > 0.25f) leave()
        }
    }
}

/** Scrolls a list with the crown. */
@Composable
internal fun Modifier.scrolledByCrown(scrollBy: suspend (Float) -> Unit): Modifier {
    val focus = remember { FocusRequester() }
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) { focus.requestFocus() }
    return onRotaryScrollEvent {
        scope.launch { scrollBy(it.verticalScrollPixels) }
        true
    }.focusRequester(focus).focusable()
}
