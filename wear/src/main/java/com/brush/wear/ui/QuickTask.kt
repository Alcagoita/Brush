/**
 * QuickTask.kt — a task that is only a kind of place (KAN-702). Being specific belongs on the phone.
 *
 * A ring of icons: the first touch says what an icon is, in the middle, and the second,
 * on that name, adds it. With large text, a list of names, because they don't fit the ring.
 */

package com.brush.wear.ui

import androidx.annotation.StringRes
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutLinearInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import com.brush.sync.WatchNewTask
import com.brush.wear.MarkDoneClient
import com.brush.wear.R
import com.brush.wear.TaskRepository
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlinx.coroutines.launch

/** How far the icons travel round the circle as one ring gives way to the other. */
private const val TURN = PI / 7
private const val MORE = "M5 12h.01M12 12h.01M19 12h.01"

/** The phone's own names for them: this is also the new task's title. */
@StringRes
private fun nameOf(kind: String): Int = when (kind) {
    "supermarket" -> R.string.kind_supermarket
    "pharmacy" -> R.string.kind_pharmacy
    "atm" -> R.string.kind_atm
    "cafe" -> R.string.kind_cafe
    "bakery" -> R.string.kind_bakery
    "florist" -> R.string.kind_florist
    "post" -> R.string.kind_post
    "park" -> R.string.kind_park
    "playground" -> R.string.kind_playground
    "viewpoint" -> R.string.kind_viewpoint
    "historical_landmark" -> R.string.kind_historical_landmark
    "museum" -> R.string.kind_museum
    "ice_cream" -> R.string.kind_ice_cream
    "library" -> R.string.kind_library
    else -> error("No name for $kind")
}

/** [waiting] are the kinds with a task already. [mine] were added since the ring opened: these can still be taken off. */
@Composable
internal fun QuickTask(
    waiting: Set<String>, mine: MutableMap<String, WatchNewTask>, phoneConnected: Boolean, active: Boolean,
) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    var chosen by remember { mutableStateOf<String?>(null) }
    var fresh by remember { mutableStateOf(false) }
    fun held(kind: String) = kind in waiting && kind !in mine
    fun removable(kind: String) = !fresh && mine[kind]?.let { TaskRepository.queue?.canTakeOff(it) } == true

    fun toggle(kind: String, title: String) {
        if (!active) return // On its way out.
        val added = mine[kind]
        if (added != null) {
            if (MarkDoneClient.takeOff(context, added)) {
                mine -= kind
                chosen = null
            } else {
                // On its way to the phone since the ring opened: it says so, and offers nothing.
                fresh = true
                return
            }
        } else if (!held(kind)) {
            MarkDoneClient.addTask(context, kind, title)?.let { mine[kind] = it; fresh = true }
        }
        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
    }

    BoxWithConstraints(Modifier.fillMaxSize().background(Palette.bg)) {
        if (LocalDensity.current.fontScale > LARGE_TEXT) {
            Names(maxWidth.value / 225f, active, mine.keys, ::held) { kind, title -> toggle(kind, title) }
            return@BoxWithConstraints
        }
        // The crown has nothing to do here, and must not turn the list behind.
        Box(Modifier.fillMaxSize().scrolledByCrown(active) {})
        val small = maxWidth.value < 208
        val u = maxWidth.value / if (small) 384f else 450f
        val kind = chosen
        Middle(
            u, small, kind,
            state = when {
                kind == null -> R.string.pick_kind
                held(kind) -> R.string.already_listed
                kind !in mine -> R.string.add_it
                removable(kind) -> R.string.take_off
                phoneConnected -> R.string.on_your_list
                else -> R.string.tell_later
            },
            canTap = kind != null && !held(kind) && (kind !in mine || removable(kind)),
        ) { title -> toggle(kind!!, title) }
        Ring(u, small, chosen, mine.keys, ::held) { chosen = it; fresh = false }
    }
}

@Composable
private fun BoxScope.Middle(
    u: Float, small: Boolean, kind: String?, @StringRes state: Int, canTap: Boolean, onTap: (String) -> Unit,
) {
    val name = stringResource(kind?.let(::nameOf) ?: R.string.quick_task)
    Column(
        Modifier.align(Alignment.Center).size(((if (small) 178 else 212) * u).dp).clip(CircleShape)
            .background(if (canTap) Palette.surface else Color.Transparent)
            .then(if (canTap) Modifier.clickable(role = Role.Button) { onTap(name) } else Modifier)
            .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }
            .padding(horizontal = (8 * u).dp),
        verticalArrangement = Arrangement.spacedBy((4 * u).dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(name, style = words(middleSize(name, small) * u, FontWeight.SemiBold, Palette.text, 1.15f))
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy((8 * u).dp)) {
            if (state == R.string.add_it) LineIcon(PLUS, Palette.quiet, (22 * u).dp, 2.4f)
            Text(stringResource(state), style = words((if (small) 23 else 25) * u, FontWeight.Medium, Palette.quiet, 1.2f))
        }
    }
}

@Composable
private fun BoxScope.Ring(
    u: Float, small: Boolean, chosen: String?, mine: Set<String>, held: (String) -> Boolean, onChoose: (String?) -> Unit,
) {
    var page by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()
    // 0 at rest. Up to 1 the old icons turn away, and from -1 the new ones turn in.
    val turn = remember { Animatable(0f) }
    fun more() {
        if (turn.isRunning) return
        onChoose(null)
        scope.launch {
            turn.animateTo(1f, tween(140, easing = FastOutLinearInEasing))
            page = 1 - page
            turn.snapTo(-1f)
            turn.animateTo(0f, tween(220, easing = LinearOutSlowInEasing))
        }
    }
    val radius = (if (small) 136 else 162) * u
    val size = ((if (small) 84 else 98) * u).dp
    val icon = ((if (small) 40 else 46) * u).dp
    val slots = QUICK_KINDS[page] + null
    slots.forEachIndexed { i, kind ->
        key(kind) {
            val angle = -PI / 2 + i * 2 * PI / slots.size
            val spot = Modifier.align(Alignment.Center).offset((radius * cos(angle)).dp, (radius * sin(angle)).dp)
            // The dots stay where they were touched.
            val place = (if (kind == null) spot else spot.graphicsLayer {
                val to = angle + turn.value * TURN
                translationX = (radius * (cos(to) - cos(angle))).toFloat() * density
                translationY = (radius * (sin(to) - sin(angle))).toFloat() * density
                alpha = 1 - abs(turn.value)
            }).size(size).clip(CircleShape)
            if (kind == null) {
                val more = stringResource(R.string.more_kinds)
                Box(place.clickable(role = Role.Button) { more() }
                    .semantics { contentDescription = more }, Alignment.Center) {
                    LineIcon(MORE, Palette.text, icon, 2.6f)
                }
            } else {
                val on = kind in mine
                val grey = held(kind)
                val label = spoken(kind, on, grey)
                Box(
                    place.background(if (on) Palette.text else if (grey) Color.Transparent else Palette.surface)
                        .then(if (kind == chosen && !on) Modifier.border((3 * u).dp, Palette.text, CircleShape) else Modifier)
                        .clickable(remember { MutableInteractionSource() }, indication = null, role = Role.Button) { onChoose(kind) }
                        .semantics { contentDescription = label },
                    Alignment.Center,
                ) {
                    Box(Modifier.shakesWhen(on)) {
                        PlaceIcon(kind, if (on) Palette.bg else if (grey) Palette.faint else Palette.text, icon)
                    }
                }
            }
        }
    }
}

/** A happy little shake, the moment a task is added. Not for one that was there already. */
@Composable
private fun Modifier.shakesWhen(added: Boolean): Modifier {
    val shake = remember { Animatable(0f) }
    var was by remember { mutableStateOf(added) }
    LaunchedEffect(added) {
        if (added && !was) {
            shake.snapTo(0f)
            shake.animateTo(1f, tween(560, easing = LinearEasing))
        }
        was = added
    }
    return graphicsLayer {
        // Three swings, each smaller than the last, and a little bigger on the way.
        val left = 1 - shake.value
        rotationZ = 20 * left * sin(shake.value * 6 * PI).toFloat()
        val grown = 1 + 0.18f * sin(shake.value * PI).toFloat()
        scaleX = grown
        scaleY = grown
    }
}

/** An icon says nothing to a screen reader, and neither does a colour. */
@Composable
private fun spoken(kind: String, on: Boolean, held: Boolean): String {
    val name = stringResource(nameOf(kind))
    return when {
        held -> "$name, ${stringResource(R.string.already_listed)}"
        on -> "$name, ${stringResource(R.string.on_your_list)}"
        else -> name
    }
}

/** Large text: the same kinds by name. The name is already there, so one touch is enough. */
@Composable
private fun Names(k: Float, active: Boolean, mine: Set<String>, held: (String) -> Boolean, onTap: (String, String) -> Unit) {
    val state = rememberScalingLazyListState(initialCenterItemIndex = 0)
    Scaffold(positionIndicator = { PositionIndicator(state) }) {
        ScalingLazyColumn(
            Modifier.fillMaxSize().scrolledByCrown(active) { state.scrollBy(it) },
            state = state,
            autoCentering = null,
            contentPadding = PaddingValues(top = (26 * k).dp, bottom = (80 * k).dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            item {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(stringResource(R.string.quick_task), style = words(13.5f * k, FontWeight.SemiBold, Palette.text, 1.2f))
                    Text(stringResource(R.string.pick_kind), Modifier.padding(horizontal = 24.dp),
                        style = words(12 * k, FontWeight.Medium, Palette.quiet, 1.2f))
                }
            }
            items(QUICK_KINDS.flatten()) { kind ->
                val on = kind in mine
                val grey = held(kind)
                val name = stringResource(nameOf(kind))
                val label = spoken(kind, on, grey)
                val ink = if (on) Palette.bg else if (grey) Palette.muted else Palette.text
                Row(
                    Modifier.fillMaxWidth(0.84f).heightIn(min = 52.dp).clip(CircleShape)
                        .background(if (on) Palette.text else if (grey) Color.Transparent else Palette.surface)
                        .clickable(enabled = !grey, role = Role.Button) { onTap(kind, name) }
                        .clearAndSetSemantics {
                            contentDescription = label
                            role = Role.Button
                            liveRegion = LiveRegionMode.Polite
                            if (grey) disabled() else onClick { onTap(kind, name); true }
                        }
                        .padding(horizontal = 14.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(9.dp),
                ) {
                    Box(Modifier.shakesWhen(on)) { PlaceIcon(kind, ink, (22 * k).dp) }
                    Column {
                        Text(name, style = words(14 * k, FontWeight.SemiBold, ink, 1.15f).copy(textAlign = TextAlign.Start))
                        if (on || grey) {
                            Text(stringResource(if (on) R.string.on_your_list else R.string.already_listed),
                                style = words(11 * k, FontWeight.Medium, ink, 1.15f).copy(textAlign = TextAlign.Start))
                        }
                    }
                }
            }
        }
    }
}
