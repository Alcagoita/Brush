/**
 * ThingList.kt — the things on one task's list, for the shop (KAN-710). A tap or a
 * swipe to the right paints one, a tap takes the paint off, and nothing moves.
 * Leaving decides what is done (`leaving` in Faces.kt). The things are written and
 * deleted on the phone; the last row deletes the whole task.
 */

package com.brush.wear.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.toggleable
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.ScalingLazyColumnDefaults
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import com.brush.wear.WatchLine
import com.brush.wear.WatchTask
import kotlinx.coroutines.launch

/** How far a swipe goes, in shares of the screen, before it paints. */
private const val PAINT_SWIPE = 0.35f

/** [onPaint] says whether it was saved: if not, the stroke goes back. */
@Composable
internal fun ThingList(
    task: WatchTask, active: Boolean, onDelete: () -> Unit, onPaint: (line: String, painted: Boolean) -> Boolean,
) {
    val state = rememberScalingLazyListState(initialCenterItemIndex = 0)
    // In shares of the 225 dp face the list was drawn for.
    val k = LocalConfiguration.current.screenWidthDp / 225f
    Scaffold(positionIndicator = { PositionIndicator(state) }) {
        ScalingLazyColumn(
            Modifier.fillMaxSize().scrolledByCrown(active) { state.scrollBy(it) },
            state = state,
            autoCentering = null,
            verticalArrangement = Arrangement.spacedBy(0.dp),
            // The last line can come up to the middle.
            contentPadding = PaddingValues(top = (20 * k).dp, bottom = (80 * k).dp),
            scalingParams = ScalingLazyColumnDefaults.scalingParams(edgeScale = 0.88f, edgeAlpha = 0.6f),
        ) {
            item(key = "title") {
                Text(task.title, Modifier.width((145 * k).dp).padding(bottom = (8 * k).dp).semantics { heading() },
                    maxLines = 1, overflow = TextOverflow.Ellipsis,
                    style = words(12.5f * k, FontWeight.Medium, Palette.muted))
            }
            // By id, so a line that arrives from the phone moves nothing the user is looking at.
            items(task.list, key = { "line/${it.id}" }) { line -> Thing(line, k) { onPaint(line.id, it) } }
            item(key = "delete") {
                Box(Modifier.padding(top = 16.dp)) { DeleteButton(task, k, onDelete) }
            }
        }
    }
}

@Composable
private fun Thing(line: WatchLine, k: Float, onPaint: (Boolean) -> Boolean) {
    val scope = rememberCoroutineScope()
    val haptics = LocalHapticFeedback.current
    val isPainted by rememberUpdatedState(line.painted)
    val save by rememberUpdatedState(onPaint)
    val paint = remember { Animatable(if (line.painted) 1f else 0f) }
    fun settle() { scope.launch { paint.animateTo(if (isPainted) 1f else 0f, tween(260)) } }
    LaunchedEffect(line.painted) { paint.animateTo(if (line.painted) 1f else 0f, tween(260)) }
    fun set(to: Boolean) {
        if (save(to)) haptics.performHapticFeedback(HapticFeedbackType.LongPress) else settle()
    }
    Box(
        Modifier.fillMaxWidth().heightIn(min = 48.dp)
            .pointerInput(Unit) {
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    // From the edge, the finger is going back.
                    if (isPainted || down.position.x < size.width * EDGE) return@awaitEachGesture
                    val start = awaitHorizontalTouchSlopOrCancellation(down.id) { change, over -> if (over > 0) change.consume() }
                        ?: return@awaitEachGesture
                    var across = 0f
                    val released = horizontalDrag(start.id) {
                        across = (it.position.x - down.position.x) / size.width
                        val progress = (across / PAINT_SWIPE).coerceIn(0f, 1f)
                        scope.launch { paint.snapTo(progress) }
                        it.consume()
                    }
                    if (released && across >= PAINT_SWIPE) set(true) else settle()
                }
            }
            .toggleable(line.painted, remember { MutableInteractionSource() }, indication = null, role = Role.Checkbox) { set(it) }
            .padding(start = (34 * k).dp, end = (19 * k).dp, top = 5.dp, bottom = 5.dp),
        contentAlignment = Alignment.CenterStart,
    ) {
        Text(line.text, Modifier.brushedOver(k) { paint.value }, maxLines = 4, overflow = TextOverflow.Ellipsis,
            style = words(18 * k, FontWeight.SemiBold, Palette.text, 1.15f).copy(textAlign = TextAlign.Start))
    }
}
