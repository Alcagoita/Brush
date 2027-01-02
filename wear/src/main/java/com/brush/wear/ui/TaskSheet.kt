/**
 * TaskSheet.kt — what a tap on a task without a list opens, and the question
 * before any task is deleted (KAN-710).
 */

package com.brush.wear.ui

import android.os.SystemClock
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material.Text
import com.brush.wear.R
import com.brush.wear.WatchTask

/** A second tap meant for the screen before this one must not land on a button here. */
private const val SETTLE_MS = 600L

@Composable
private fun rememberSettled(): () -> Boolean {
    val since = remember { SystemClock.uptimeMillis() }
    return { SystemClock.uptimeMillis() - since > SETTLE_MS }
}

@Composable
internal fun TaskActions(task: WatchTask, active: Boolean, onBrush: () -> Unit, onDelete: () -> Unit) = Sheet(active) { k ->
    val settled = rememberSettled()
    Text(task.title, Modifier.width((150 * k).dp).semantics { heading() }, maxLines = 2, overflow = TextOverflow.Ellipsis,
        style = words(17 * k, FontWeight.SemiBold, Palette.text, 1.17f))
    Spacer(Modifier.height((10 * k).dp))
    // What was seen so far (KAN-708), as painted on the phone. Nothing here can be tapped.
    if (task.seen.isNotEmpty()) {
        task.seen.forEach { name ->
            Text(name, Modifier.width((165 * k).dp).padding(vertical = (6 * k).dp).brushedOver(k) { 1f },
                maxLines = 3, overflow = TextOverflow.Ellipsis,
                style = words(15 * k, FontWeight.Medium, Palette.text, 1.15f))
        }
        Spacer(Modifier.height((10 * k).dp))
    }
    SheetButton(stringResource(R.string.brush), stringResource(R.string.brush_task, task.title), k, Palette.paint, pill = true) {
        if (settled()) onBrush()
    }
    Spacer(Modifier.height((8 * k).dp))
    DeleteButton(task, k) { if (settled()) onDelete() }
}

@Composable
internal fun DeleteButton(task: WatchTask, k: Float, onClick: () -> Unit) =
    SheetButton(stringResource(R.string.delete), stringResource(R.string.delete_task, task.title), k, Palette.quiet, onClick = onClick)

/** Deleting can't be undone, so it asks. */
@Composable
internal fun DeleteQuestion(task: WatchTask, active: Boolean, onDelete: () -> Unit, onCancel: () -> Unit) = Sheet(active) { k ->
    val settled = rememberSettled()
    Text(stringResource(R.string.delete_question),
        Modifier.width((150 * k).dp).semantics { heading(); liveRegion = LiveRegionMode.Polite },
        style = words(17 * k, FontWeight.SemiBold, Palette.text, 1.17f))
    Spacer(Modifier.height((4 * k).dp))
    Text(task.title, Modifier.width((170 * k).dp), maxLines = 2, overflow = TextOverflow.Ellipsis,
        style = words(14 * k, FontWeight.Medium, Palette.muted, 1.2f))
    SheetButton(stringResource(R.string.delete), stringResource(R.string.delete_task, task.title), k, Palette.quiet) {
        if (settled()) onDelete()
    }
    SheetButton(stringResource(R.string.cancel), stringResource(R.string.cancel), k, Palette.text, pill = true) {
        if (settled()) onCancel()
    }
}

/** In the middle of the screen, and scrolling when large text needs more room. Nothing under it can be touched. */
@Composable
private fun Sheet(active: Boolean, content: @Composable ColumnScope.(k: Float) -> Unit) {
    // In shares of the 225 dp face it was drawn for.
    val k = LocalConfiguration.current.screenWidthDp / 225f
    val state = rememberScrollState()
    Column(
        Modifier.fillMaxSize().background(Palette.bg).pointerInput(Unit) { detectTapGestures {} }
            .scrolledByCrown(active) { state.scrollBy(it) }
            .verticalScroll(state).padding(vertical = (26 * k).dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) { content(k) }
}

@Composable
private fun SheetButton(
    text: String, label: String, k: Float, color: Color, pill: Boolean = false, onClick: () -> Unit,
) = Box(
    Modifier.width((if (pill) 165 * k else 140 * k).dp).heightIn(min = 48.dp).clip(CircleShape)
        .then(if (pill) Modifier.background(Palette.surface) else Modifier)
        .clickable(role = Role.Button, onClick = onClick).semantics { contentDescription = label }
        .padding(horizontal = 12.dp, vertical = 4.dp),
    contentAlignment = Alignment.Center,
) { Text(text, style = words(15 * k, FontWeight.SemiBold, color, 1.17f)) }
