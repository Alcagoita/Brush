/**
 * TaskFace.kt — one task on the whole face, and the full list.
 */

package com.brush.wear.ui

import android.os.SystemClock
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.ScalingLazyColumnDefaults
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeTextDefaults
import com.brush.wear.MarkDoneClient
import com.brush.wear.R
import com.brush.wear.WatchLine
import com.brush.wear.WatchPlace
import com.brush.wear.WatchTask
import kotlin.math.abs
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import androidx.compose.ui.graphics.drawscope.Stroke as StrokeStyle

private const val TITLE_LINE = 1.17f
private const val CHEVRON = "M9 5l7 7-7 7"
internal const val PLUS = "M12 4v16M4 12h16"

/** [unit] is the screen's width in dp. Every measure of [layout] is a share of it. */
@Composable
internal fun BoxScope.TaskFace(
    task: WatchTask, count: Int, index: Int, near: Boolean, close: Boolean, away: Boolean, done: Boolean,
    hint: Boolean, kept: List<WatchLine>, paint: () -> Float, slide: () -> Float, layout: Layout, unit: Float,
    onNudge: () -> Unit, onBrush: () -> Unit, onUndo: () -> Unit, onList: () -> Unit, onThings: () -> Unit,
) {
    val k = unit / layout.width
    fun Float.u() = (this * k).dp
    fun Float.t() = this * k
    var spot by remember(task.id, task.places) { mutableIntStateOf(0) }
    val place = task.places.getOrNull(spot)?.takeIf { close }
    // A touch on a task with a list opens it. On any other it offers the brush, for
    // whoever can't swipe. Two touches, so never by accident.
    var offered by remember(task.id, done) { mutableStateOf(false) }
    val offerMs = MarkDoneClient.offerMs(LocalContext.current)
    LaunchedEffect(offered) { if (offered) { delay(offerMs); offered = false } }
    val brushLabel = stringResource(R.string.brush_task, task.title)
    val unbrushLabel = stringResource(R.string.unbrush_task, task.title)
    val openLabel = stringResource(R.string.open_things, task.title)
    // A second tap meant for "Brush away" must not land on what takes its place.
    val paintedAt = remember(task.id, done) { SystemClock.uptimeMillis() }
    fun settled() = !done || SystemClock.uptimeMillis() - paintedAt > 600
    // Nor may one meant for the undo open the list.
    var undoneAt by remember(task.id) { mutableLongStateOf(0L) }
    val hasList = task.list.isNotEmpty()
    val tap by rememberUpdatedState {
        when {
            done -> if (settled()) { undoneAt = SystemClock.uptimeMillis(); onUndo() }
            hasList -> if (SystemClock.uptimeMillis() - undoneAt > 600) onThings()
            else -> { offered = true; onNudge() }
        }
    }

    Canvas(Modifier.fillMaxSize()) {
        val px = size.width / layout.width
        // Tall enough for two lines of the title, or all of it when the text is large.
        val height = if (layout.titleH > 150) layout.titleH - 14 else layout.titleH - 3
        val stroke = stroke(paint(), layout.width, layout.titleY + layout.titleH / 2, height)
        scale(px, Offset.Zero) { paintStroke(stroke) }
    }

    if (layout.showClock) {
        Text(
            TimeTextDefaults.timeSource(TimeTextDefaults.timeFormat()).currentTime,
            Modifier.align(Alignment.TopCenter).offset(y = layout.clockY.u()),
            style = words(layout.clockSize.t(), FontWeight.Medium, Palette.muted, tabular = true),
        )
    }

    Box(
        Modifier.fillMaxSize().graphicsLayer {
            translationY = slide() * 90 * size.width / layout.width
            alpha = 1 - abs(slide()) * 0.8f
        },
    ) {
        // Anywhere on the task that isn't a button of its own.
        if (hasList && !done) Box(Modifier.fillMaxSize().pointerInput(Unit) { detectTapGestures { tap() } })
        if (away && (done || index == 0)) {
            Slot(layout.noticeY.u(), layout.noticeW.u(), layout.noticeH.u()) {
                Text(
                    stringResource(if (done) R.string.tell_later else R.string.phone_away),
                    Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    style = words(layout.noticeSize.t(), FontWeight.Medium, Palette.quiet, lineHeight = 1.2f),
                )
            }
        }
        if (layout.showIcon && task.icon != null) {
            Slot(layout.iconY.u(), layout.iconSize.u(), layout.iconSize.u()) {
                PlaceIcon(task.icon, if (near) Palette.accent else Palette.muted, layout.iconSize.u())
            }
        }
        Slot(
            layout.titleY.u(), layout.titleW.u(), layout.titleH.u(),
            Modifier.pointerInput(Unit) { detectTapGestures { tap() } }.clearAndSetSemantics {
                contentDescription = if (done) unbrushLabel else if (hasList) openLabel else brushLabel
                role = Role.Button
                // Whoever hears the button's name has already been asked.
                onClick { if (done) onUndo() else if (hasList) onThings() else onBrush(); true }
                // The swipe, for whoever can't make it. Offered by the screen reader only.
                if (hasList && !done) customActions = listOf(CustomAccessibilityAction(brushLabel) { onBrush(); true })
            },
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f, fill = false)) { Title(task.title, layout.titleSize * k, layout.titleH * k) }
                // There is a list behind it, said as on the phone's Nearby card.
                if (hasList && !done) {
                    Spacer(Modifier.width(6.dp))
                    LineIcon(CHEVRON, if (near) Palette.nearText else Palette.quiet, 14.dp, 1.8f)
                }
            }
        }
        if (done) {
            Slot(layout.subY.u(), layout.subW.u(), 60f.u()) {
                Text(
                    stringResource(R.string.brushed), Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    style = words(layout.subSize.t(), FontWeight.Medium, Palette.text),
                )
            }
        } else if (kept.isNotEmpty()) {
            val style = words((layout.subSize - 1).t(), FontWeight.Medium, Palette.text, lineHeight = 1.2f)
            Slot(layout.subY.u(), layout.subW.u(), (layout.waitingY - layout.subY).u(), align = Alignment.TopCenter) {
                Text(keptSentence(kept, style, layout.subW.u()),
                    Modifier.semantics { liveRegion = LiveRegionMode.Polite }, style = style)
            }
        } else if (place != null) {
            PlaceName(
                place, near, more = task.places.size > 1, title = task.title, size = layout.subSize.t(),
                hidden = { paint() > 0.2f },
                modifier = Modifier.align(Alignment.TopCenter).offset(y = layout.subY.u())
                    .size(layout.subW.u(), ((if (hint) layout.hintY else layout.waitingY) - layout.subY).u()),
                lines = layout.placeLines,
            ) { spot = (spot + 1) % task.places.size }
        }
        val counts = stringArrayResource(R.array.counts)
        val waiting = stringResource(R.string.waiting, counts.getOrNull(count - 1) ?: count.toString())
        when {
            // Everything is brushed: the list with the painted ones comes by itself.
            count == 0 -> Unit
            offered && !done -> Action(stringResource(R.string.brush), brushLabel,
                layout.waitingY.u(), layout.waitingW.u(), (layout.width - layout.waitingY).u(),
                words(layout.waitingSize.t(), FontWeight.SemiBold, Palette.paint), onClick = onBrush)
            kept.isNotEmpty() -> stringResource(R.string.no_need).let { Action(it, it,
                layout.waitingY.u(), layout.waitingW.u(), (layout.width - layout.waitingY).u(),
                words(layout.waitingSize.t(), FontWeight.SemiBold, Palette.paint), onClick = onBrush) }
            hint && !done -> Action(stringResource(R.string.hint), stringResource(R.string.hint).replace('\n', ' '),
                layout.hintY.u(), 300f.u(), (layout.width - layout.hintY).u(),
                words(layout.hintSize.t(), FontWeight.Medium, Palette.quiet, lineHeight = 1.2f)) { tap() }
            else -> Action(waiting, stringResource(R.string.open_list, waiting),
                layout.waitingY.u(), layout.waitingW.u(), (layout.width - layout.waitingY).u(),
                words(layout.waitingSize.t(), FontWeight.Medium, Palette.quiet, tabular = true)) { if (settled()) onList() }
        }
    }

    if (count > 1 && !done) PositionMark(index, count, layout.width)
}

/** The one thing to touch at the bottom. Its target runs down to the screen's edge. */
@Composable
private fun BoxScope.Action(
    text: String, label: String, y: Dp, width: Dp, height: Dp, style: TextStyle, onClick: () -> Unit,
) = Slot(
    y, width, height,
    Modifier.clickable(remember { MutableInteractionSource() }, indication = null, role = Role.Button, onClick = onClick)
        .semantics { contentDescription = label },
    Alignment.TopCenter,
) { Text(text, Modifier.padding(top = 2.dp), maxLines = 2, style = style) }

/** In words up to nine. */
@Composable
private fun countWord(count: Int) = stringArrayResource(R.array.counts).getOrNull(count - 1) ?: count.toString()

/** "I kept rice and tomatoes for next time." A name is never cut: what doesn't fit two lines is counted. */
@Composable
private fun keptSentence(rest: List<WatchLine>, style: TextStyle, width: Dp): String {
    val counted = if (rest.size == 1) stringResource(R.string.kept_one_thing)
        else stringResource(R.string.kept_things, countWord(rest.size).lowercase())
    if (rest.size > 2) return counted
    val names = rest.map { insideSentence(it.text) }
    val named = if (names.size == 1) stringResource(R.string.kept_one, names[0])
        else stringResource(R.string.kept_two, names[0], names[1])
    val measurer = rememberTextMeasurer()
    val room = with(LocalDensity.current) { width.roundToPx() }
    val fits = remember(named, style, room) {
        !measurer.measure(named, style, maxLines = 2, constraints = Constraints(maxWidth = room)).hasVisualOverflow
    }
    return if (fits) named else counted
}

/** A box at a height of its own, centred across the round screen. */
@Composable
private fun BoxScope.Slot(
    y: Dp, width: Dp, height: Dp, modifier: Modifier = Modifier,
    align: Alignment = Alignment.Center, content: @Composable BoxScope.() -> Unit,
) = Box(Modifier.align(Alignment.TopCenter).offset(y = y).size(width, height).then(modifier), align, content = content)

/** The user's own words. Long ones get smaller before they are cut. */
@Composable
private fun Title(title: String, size: Float, height: Float) {
    val scale = LocalDensity.current.fontScale
    val sizes = remember(size) { listOf(size, size * 0.85f, size * 0.72f) }
    var step by remember(title, size, height, scale) { mutableIntStateOf(0) }
    Text(
        title,
        style = words(sizes[step], FontWeight.SemiBold, Palette.text, TITLE_LINE),
        maxLines = (height / (sizes[step] * scale * TITLE_LINE)).toInt().coerceAtLeast(1),
        overflow = TextOverflow.Ellipsis,
        onTextLayout = { if (it.hasVisualOverflow && step < sizes.lastIndex) step++ },
    )
}

/**
 * Where the task can be solved, with the distance on a line of its own. A tap
 * offers the next place, and comes back round to the first.
 */
@Composable
private fun PlaceName(
    place: WatchPlace, near: Boolean, more: Boolean, title: String, size: Float, lines: Int, hidden: () -> Boolean,
    modifier: Modifier, onAnother: () -> Unit,
) {
    val color = if (near) Palette.nearText else Palette.quiet
    val another = stringResource(R.string.another_place, "${place.name}, ${place.distance}", title)
    val tap = if (!more) Modifier else Modifier
        .clickable(remember { MutableInteractionSource() }, indication = null, role = Role.Button, onClick = onAnother)
        .semantics { contentDescription = another; liveRegion = LiveRegionMode.Polite }
    Column(
        modifier.graphicsLayer { alpha = if (hidden()) 0f else 1f }.then(tap),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(place.name, maxLines = lines, overflow = TextOverflow.Ellipsis,
            style = words(size, FontWeight.Medium, color, lineHeight = 1.18f))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(place.distance, maxLines = 1, style = words(size, FontWeight.SemiBold, color, 1.18f, tabular = true))
            if (more) {
                Spacer(Modifier.width(4.dp))
                LineIcon(CHEVRON, color, 13.dp, 1.8f)
            }
        }
    }
}

/** Where this task sits among the others, along the crown's side. */
@Composable
private fun PositionMark(index: Int, count: Int, width: Float) = Canvas(Modifier.fillMaxSize()) {
    val u = size.width / width
    val inset = 9 * u
    fun arc(from: Float, sweep: Float, alpha: Float) = drawArc(
        Palette.text, from, sweep, false, Offset(inset, inset), Size(size.width - 2 * inset, size.height - 2 * inset),
        alpha, StrokeStyle(7 * u, cap = StrokeCap.Round),
    )
    arc(-13f, 26f, 0.18f)
    arc(-13f + 26f * index / count, 26f / count, 1f)
}

/** One of the app's place icons. A kind the watch doesn't know is a map pin, as on the phone. */
@Composable
internal fun PlaceIcon(key: String, color: Color, size: Dp) =
    LineIcon(PLACE_ICONS[key] ?: PLACE_ICONS.getValue("pin"), color, size, 1.6f)

@Composable
internal fun LineIcon(data: String, color: Color, size: Dp, weight: Float) {
    val path = remember(data) { PathParser().parsePathString(data).toPath() }
    Canvas(Modifier.size(size)) {
        scale(this.size.width / 24f, Offset.Zero) {
            drawPath(path, color, style = StrokeStyle(weight, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}

private fun List<Bristle>.toPath() = Path().also { path ->
    forEach {
        path.moveTo(it.x0, it.y0)
        path.quadraticBezierTo(it.cx, it.cy, it.x1, it.y1)
    }
}

private fun DrawScope.paintStroke(stroke: Stroke) {
    drawPath(stroke.body.toPath(), Palette.accent, alpha = 0.42f,
        style = StrokeStyle(stroke.thickness, cap = StrokeCap.Round))
    drawPath(stroke.edge.toPath(), Palette.paint, alpha = 0.8f, style = StrokeStyle(2.4f, cap = StrokeCap.Round))
}

/**
 * A quick task, then everything waiting, then what was brushed here today. A tap opens
 * a waiting task on the whole face, and brings a painted one back.
 */
@Composable
internal fun TaskList(
    tasks: List<WatchTask>, painted: List<WatchTask>, now: Long, phoneConnected: Boolean, active: Boolean,
    onQuickTask: () -> Unit, onOpen: (WatchTask) -> Unit, onUndo: (WatchTask) -> Boolean,
) {
    val state = rememberScalingLazyListState(initialCenterItemIndex = 0)
    // In shares of the 225 dp face the list was drawn for.
    val k = LocalConfiguration.current.screenWidthDp / 225f
    // Out of sight, it goes back to the top for the next time.
    LaunchedEffect(active) { if (!active) { delay(300); state.scrollToItem(0) } }
    Scaffold(positionIndicator = { PositionIndicator(state) }) {
        ScalingLazyColumn(
            Modifier.fillMaxSize().scrolledByCrown(active) { state.scrollBy(it) },
            state = state,
            // The list starts near the top and its last row can come up to the middle.
            autoCentering = null,
            contentPadding = PaddingValues(top = (26 * k).dp, bottom = (97 * k).dp),
            // The usual edge shrinks a title to 70%, too small to read.
            scalingParams = ScalingLazyColumnDefaults.scalingParams(edgeScale = 0.88f, edgeAlpha = 0.6f),
        ) {
            item(key = "quick") { QuickTaskButton(k, onQuickTask) }
            if (tasks.isEmpty()) item(key = "empty") {
                Text(stringResource(R.string.empty), Modifier.padding(top = (6 * k).dp, bottom = (4 * k).dp),
                    style = words(18 * k, FontWeight.SemiBold, Palette.text, 1.17f))
            }
            items(tasks, key = { it.id }) { task ->
                val near = task.isNear(now, phoneConnected)
                Row(
                    Modifier.fillMaxWidth().heightIn(min = 48.dp)
                        .clickable(role = Role.Button) { onOpen(task) }
                        .padding(start = (27 * k).dp, end = (19 * k).dp, top = 5.dp, bottom = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Box(Modifier.size((21 * k).dp)) {
                        task.icon?.let { PlaceIcon(it, if (near) Palette.paint else Palette.muted, (21 * k).dp) }
                    }
                    Column {
                        Text(task.title, maxLines = 2, overflow = TextOverflow.Ellipsis,
                            style = words(17 * k, FontWeight.SemiBold, Palette.text, 1.15f).copy(textAlign = TextAlign.Start))
                        if (task.isClose(now, phoneConnected)) {
                            val place = task.places.first()
                            // The distance stays in one piece, and a long name takes another line.
                            Text("${place.name} ·\u00a0${place.distance.replace(' ', '\u00a0')}", maxLines = 3,
                                style = words(13.5f * k, FontWeight.Medium, if (near) Palette.nearText else Palette.quiet,
                                    lineHeight = 1.2f, tabular = true).copy(textAlign = TextAlign.Start))
                        }
                    }
                }
            }
            if (painted.isNotEmpty()) item(key = "gap") { Spacer(Modifier.height((8 * k).dp)) }
            items(painted, key = { "painted/${it.id}" }) { task -> PaintedRow(task, k) { onUndo(task) } }
        }
    }
}

/** A brushed task, under the same stroke as on the whole face. The paint pulls back before the task moves up. */
@Composable
private fun PaintedRow(task: WatchTask, k: Float, onUndo: () -> Boolean) {
    val scope = rememberCoroutineScope()
    val haptics = LocalHapticFeedback.current
    val paint = remember(task.brush) { Animatable(1f) }
    val label = stringResource(R.string.unbrush_task, task.title)
    Row(
        Modifier.fillMaxWidth().heightIn(min = 48.dp)
            .clickable(remember { MutableInteractionSource() }, indication = null, role = Role.Button) {
                if (paint.value == 1f && !paint.isRunning) scope.launch {
                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    paint.animateTo(0f, tween(300))
                    if (!onUndo()) paint.animateTo(1f, tween(260))
                }
            }
            .clearAndSetSemantics {
                contentDescription = label
                role = Role.Button
                onClick { onUndo() }
            }
            .padding(start = (27 * k).dp, end = (19 * k).dp, top = 5.dp, bottom = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(Modifier.size((21 * k).dp)) { task.icon?.let { PlaceIcon(it, Palette.muted, (21 * k).dp) } }
        Text(task.title,
            Modifier.brushedOver(k) { paint.value },
            maxLines = 2, overflow = TextOverflow.Ellipsis,
            style = words(17 * k, FontWeight.SemiBold, Palette.text, 1.15f).copy(textAlign = TextAlign.Start))
    }
}

/** The stroke behind a title in a list, ending just after it. */
internal fun Modifier.brushedOver(k: Float, progress: () -> Float) = drawBehind {
    // In the face's pixels: two to a dp.
    val px = k * density / 2
    val width = size.width / px
    val height = size.height / px
    scale(px, Offset.Zero) { paintStroke(stroke(progress(), width, height / 2, height + 8, end = width + 26)) }
}

@Composable
private fun QuickTaskButton(k: Float, onClick: () -> Unit) = Row(
    Modifier.heightIn(min = 40.dp).clip(CircleShape).background(Palette.surface)
        .clickable(role = Role.Button, onClick = onClick).padding(horizontal = (15 * k).dp, vertical = 6.dp),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(6.dp),
) {
    LineIcon(PLUS, Palette.text, (13 * k).dp, 2.2f)
    Text(stringResource(R.string.quick_task), style = words(13.5f * k, FontWeight.Medium, Palette.text))
}
