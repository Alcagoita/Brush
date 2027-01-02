/**
 * Faces.kt — what the watch shows and in what order, without any drawing.
 */

package com.brush.wear.ui

import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.brush.sync.WatchBrush
import com.brush.wear.BrushQueue
import com.brush.wear.WatchLine
import com.brush.wear.WatchTask
import java.util.Locale
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/** The phone only speaks up when the user moves, so an older "you are here" may be about another street. */
internal const val NEAR_FOR_MS = 20 * 60_000L

internal fun WatchTask.isClose(now: Long, phoneConnected: Boolean) =
    phoneConnected && places.isNotEmpty() && now - nearAt < NEAR_FOR_MS

internal fun WatchTask.isNear(now: Long, phoneConnected: Boolean) = near && isClose(now, phoneConnected)

/** What is waiting: what can be solved right now, then what is close, then the rest. The one just painted stays until it leaves. */
internal fun openTasks(
    tasks: List<WatchTask>, paintedId: String?, now: Long, phoneConnected: Boolean,
): List<WatchTask> = tasks.filter { !it.done || it.id == paintedId }
    .sortedBy {
        when {
            it.isNear(now, phoneConnected) -> 0
            it.isClose(now, phoneConnected) -> 1
            else -> 2
        }
    }

/** Brushed here today, the latest first. They stay at the end of the list, painted, and a tap brings one back. */
internal fun paintedTasks(tasks: List<WatchTask>, day: String): List<WatchTask> =
    tasks.filter { it.done && it.brush?.day == day }.sortedByDescending { it.brush!!.at }

/** The task to show once the one at [index] is gone: the next one, or the last. */
internal fun afterLeaving(open: List<WatchTask>, index: Int): String? =
    (open.getOrNull(index + 1) ?: open.getOrNull(index - 1))?.id

internal enum class Leaving { DONE, KEPT, NOTHING }

/**
 * What leaving a list does, as on the phone (leaveList.ts). [before] has the lines
 * already painted when it was opened: a visit that painted nothing says nothing.
 */
internal fun leaving(list: List<WatchLine>, before: Set<String>): Leaving = when {
    list.isEmpty() -> Leaving.NOTHING
    list.all { it.painted } -> Leaving.DONE
    list.any { it.painted && it.id !in before } -> Leaving.KEPT
    else -> Leaving.NOTHING
}

private val CAPITAL_ONLY_FIRST = Regex("^\\p{Lu}(\\p{Ll}[^\\p{Lu}]*)?$")

/** "Eggs" → "eggs"; "Coca-Cola" and "USB cable" stay. The same as insideSentence.ts on the phone. */
internal fun insideSentence(text: String): String =
    if (CAPITAL_ONLY_FIRST.matches(text.split(Regex("\\s")).first())) text.take(1).lowercase(Locale.ROOT) + text.drop(1)
    else text

internal class Painted(val task: WatchTask, val brush: WatchBrush)

/**
 * Which task is on the face. Gestures outlive the drawing they were made for, so they
 * ask here every time and never carry a position of their own.
 */
internal class Faces(tasks: State<List<WatchTask>>, phoneConnected: State<Boolean>) {
    private val tasks by tasks
    private val phoneConnected by phoneConnected
    var now by mutableLongStateOf(System.currentTimeMillis())
    /** Null until the user touches the screen: what is close by may still arrive and go first. */
    var currentId by mutableStateOf<String?>(null)
    var painted by mutableStateOf<Painted?>(null)
    /** The task whose list was just left with some of it painted: its face says what was kept. */
    var keptId by mutableStateOf<String?>(null)

    val open get() = openTasks(tasks, painted?.task?.id, now, phoneConnected)
    val index get() = indexIn(open)
    val waiting get() = open.filterNot { it.done }
    val brushed get() = paintedTasks(tasks, BrushQueue.dayOf(now))
    /** Kinds of place that already have a task waiting. */
    val kinds get() = tasks.mapNotNullTo(mutableSetOf()) { it.kind.takeIf { _ -> !it.done } }
    // Another device can take the painted one off the list. It still leaves in its own time.
    val task get() = painted?.task ?: open.let { it.getOrNull(indexIn(it)) }

    /** What "I kept" speaks of, or nothing to say. */
    val kept get() = task?.takeIf { painted == null && it.id == keptId }?.openLines.orEmpty()

    private fun indexIn(open: List<WatchTask>) =
        open.indexOfFirst { it.id == (painted?.task?.id ?: currentId) }.coerceAtLeast(0)

    /** Moves [by] tasks. False at either end. */
    fun move(by: Int): Boolean {
        val next = open.let { it.getOrNull(indexIn(it) + by) } ?: return false
        currentId = next.id
        return true
    }

    /** The painted task goes, and the one after it takes its place. */
    fun leavePainted() {
        currentId = open.let { afterLeaving(it, indexIn(it)) }
        painted = null
    }
}

/** One bristle: a curve from (x0, y0) to (x1, y1), pulled towards (cx, cy). */
internal data class Bristle(
    val x0: Float, val y0: Float, val cx: Float, val cy: Float, val x1: Float, val y1: Float,
)

internal class Stroke(val body: List<Bristle>, val edge: List<Bristle>, val thickness: Float)

// The same uneven bristles every time, so the stroke doesn't shimmer as it grows.
private fun uneven(i: Int): Float {
    val x = sin(i * 91.7 + 4.3) * 43758.5
    return (x - floor(x)).toFloat()
}

private const val BRISTLES = 22

/**
 * The brush stroke painted as far as [progress] (0 to 1) across [width], [height] tall around [middle].
 * On the face it ends past the screen. In the list it ends at [end], just after the title.
 */
internal fun stroke(
    progress: Float, width: Float, middle: Float, height: Float, end: Float = width + 130,
): Stroke {
    // Bristles bend and trail less in a small stroke.
    val bend = min(1f, height / 100)
    val trail = if (end < width + 130) 0.35f else 1f
    val body = mutableListOf<Bristle>()
    val edge = mutableListOf<Bristle>()
    if (progress > 0.01f) {
        for (i in 0 until BRISTLES) {
            val f = i / (BRISTLES - 1f)
            val y = middle - height / 2 + f * height
            val lag = (uneven(i) * 54 + abs(f - 0.5f) * 60) * trail
            val x0 = -20 + uneven(i + 40) * 14
            val x1 = max(x0 + 2, progress * end - lag)
            body += Bristle(x0, y + 6 * bend, (x0 + x1) / 2, y + (uneven(i + 80) * 5 - 9) * bend, x1, y + 3 * bend)
        }
        for (i in 0 until 15) {
            val y = middle + (if (i % 2 == 1) -1 else 1) * (height / 2 + (uneven(i + 7) * 7 - 5) * bend)
            val from = uneven(i + 19) * 0.45f
            val x0 = from * width
            val x1 = min((from + 0.25f + uneven(i + 61) * 0.5f) * width, progress * (end - 40 * trail) - uneven(i + 3) * 50 * trail)
            if (x1 > x0 + 8) edge += Bristle(x0, y + 3 * bend, (x0 + x1) / 2, y - 5 * bend, x1, y + bend)
        }
    }
    return Stroke(body, edge, height / BRISTLES * 1.75f)
}

/**
 * Where everything sits, in the approved mockup's pixels: two to a dp on a
 * 192 dp (small) or 225 dp (large) round screen. Other sizes scale from these.
 */
internal data class Layout(
    val width: Float,
    val clockY: Float, val clockSize: Float,
    val noticeY: Float, val noticeW: Float, val noticeH: Float, val noticeSize: Float = 25f,
    val iconY: Float, val iconSize: Float,
    val titleY: Float, val titleH: Float, val titleW: Float, val titleSize: Float,
    val subY: Float, val subW: Float, val subSize: Float,
    val waitingY: Float, val waitingW: Float, val waitingSize: Float,
    val hintSize: Float = waitingSize, val placeLines: Int = 2,
    val showClock: Boolean = true, val showIcon: Boolean = true,
) {
    /** The hint takes two lines, so it starts higher than the count. */
    val hintY get() = waitingY - 30
}

private val SMALL = Layout(
    width = 384f, clockY = 16f, clockSize = 22f, noticeY = 43f, noticeW = 240f, noticeH = 61f, iconY = 58f, iconSize = 44f,
    titleY = 104f, titleH = 114f, titleW = 296f, titleSize = 34f, subY = 218f, subW = 334f, subSize = 26f,
    waitingY = 328f, waitingW = 200f, waitingSize = 23f,
)
private val LARGE = Layout(
    width = 450f, clockY = 20f, clockSize = 24f, noticeY = 56f, noticeW = 290f, noticeH = 66f, iconY = 66f, iconSize = 52f,
    titleY = 122f, titleH = 134f, titleW = 344f, titleSize = 40f, subY = 256f, subW = 390f, subSize = 29f,
    waitingY = 384f, waitingW = 240f, waitingSize = 25f,
)

/** [notice] is the line about the phone being away. It takes the icon's place, and the clock's when text is large. */
internal fun layoutFor(widthDp: Float, largeText: Boolean, notice: Boolean, painted: Boolean, hint: Boolean = false): Layout {
    // Large text, or the hint, leaves room for the distance and one line of the name.
    // The hint keeps its size: any larger and the round edge would cut it.
    val base = (if (widthDp < 208) SMALL else LARGE).let {
        if (largeText) it.copy(placeLines = 1, hintSize = it.waitingSize / 1.3f) else if (hint) it.copy(placeLines = 1) else it
    }
    return when {
        notice && largeText -> base.copy(noticeY = base.titleY - 66, noticeH = 64f, noticeSize = 20f,
            showClock = false, showIcon = false)
        notice && painted -> base.copy(noticeY = base.noticeY - 8, showClock = false, showIcon = false)
        notice -> base.copy(showIcon = false)
        largeText -> base.copy(titleY = 62f, titleH = base.subY - 62f, showIcon = false)
        else -> base
    }
}

/**
 * The kinds of place a quick task can be for, one ring each: errands, then a stroll.
 * Each makes sense on foot, needs no more than its name, and has an icon of its own. So no restaurant
 * or store (which kind?), no gym (your own, not any), no haircut (often booked) and no gas.
 */
internal val QUICK_KINDS = listOf(
    listOf("supermarket", "pharmacy", "atm", "cafe", "bakery", "florist", "post"),
    listOf("park", "playground", "viewpoint", "historical_landmark", "museum", "ice_cream", "library"),
)

/** The largest size a kind's name can take in the middle of the ring without breaking a word. */
internal fun middleSize(name: String, small: Boolean): Float =
    min(if (small) 27f else 33f, (if (small) 162f else 200f) / (0.6f * name.split(' ').maxOf { it.length }))
