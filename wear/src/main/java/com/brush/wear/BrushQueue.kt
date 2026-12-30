package com.brush.wear

import com.brush.sync.WatchBrush
import com.brush.sync.WatchNewTask
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * What was done on this watch: brushes, brushes taken back, and quick tasks.
 * It is saved before the screen says so, and kept until the phone has it and
 * the phone's own list shows it.
 *
 * An open task carrying our receipt was undone on the phone. Older lists
 * cannot restore it, and only the RPC reply can stop delivery retries.
 */
class BrushQueue(saved: String?, private val save: (String) -> Boolean) {
    private data class Entry(
        val brush: WatchBrush, val phone: String, val acknowledged: Boolean,
        /** The task as the watch last saw it: the phone's list no longer has it. */
        val title: String, val icon: String?, val kind: String?,
        /** Taken back. The phone may or may not have had the brush. */
        val undo: Boolean = false,
        /** It took the place of an undo the phone may not have had yet. */
        val overUndo: Boolean = false,
        val acknowledgedAt: Long = 0L,
    ) {
        fun row(done: Boolean) = WatchTask(brush.uid, phone, brush.id, title, done, icon, kind,
            brush = brush.takeIf { done })
    }
    private data class Added(val task: WatchNewTask, val phone: String, val acknowledgedAt: Long = 0L)
    private data class State(val brushes: List<Entry>, val added: List<Added>)

    private var state = JSONArray(saved ?: "[]").let { array ->
        val items = List(array.length()) { array.getJSONObject(it) }
        State(
            items.mapNotNull { item ->
                val brush = WatchBrush.decode(item.optString("brush")) ?: return@mapNotNull null
                Entry(brush, item.getString("phone"), item.getBoolean("ack"), item.optString("title"),
                    item.optString("icon").ifBlank { null }, item.optString("kind").ifBlank { null },
                    item.optBoolean("undo"), item.optBoolean("overUndo"), item.optLong("ackAt"))
            },
            items.mapNotNull { item ->
                val task = WatchNewTask.decode(item.optString("new")) ?: return@mapNotNull null
                Added(task, item.getString("phone"), item.optLong("ackAt"))
            },
        )
    }

    private fun replace(next: State): Boolean {
        if (next == state) return true
        val json = JSONArray()
        next.brushes.forEach { json.put(JSONObject().put("brush", it.brush.encode()).put("phone", it.phone)
            .put("ack", it.acknowledged).put("title", it.title).put("icon", it.icon).put("kind", it.kind)
            .put("undo", it.undo).put("overUndo", it.overUndo).put("ackAt", it.acknowledgedAt)) }
        next.added.forEach { json.put(JSONObject().put("new", it.task.encode()).put("phone", it.phone)
            .put("ackAt", it.acknowledgedAt)) }
        if (!save(json.toString())) return false
        state = next
        return true
    }

    private fun replaceBrushes(next: List<Entry>) = replace(state.copy(brushes = next))
    private fun entry(brush: WatchBrush) = state.brushes.find { it.brush == brush }

    @Synchronized
    fun add(brush: WatchBrush, task: WatchTask): Boolean {
        val before = state.brushes.find { it.brush.uid == brush.uid && it.brush.id == brush.id }
        if (before?.undo == false) return false
        return replaceBrushes(state.brushes - setOfNotNull(before) +
            Entry(brush, task.phone, false, task.title, task.icon, task.kind,
                overUndo = before?.acknowledged == false))
    }

    /** Brushes and undos the phone hasn't confirmed. */
    @Synchronized
    fun waiting() = state.brushes.filterNot { it.acknowledged }.map { it.brush }

    @Synchronized
    fun phoneFor(brush: WatchBrush) = entry(brush)?.takeIf { !it.acknowledged }?.phone

    @Synchronized
    fun isUndo(brush: WatchBrush) = entry(brush)?.undo == true

    /** [undo] is what the phone was told: an answer to the brush says nothing about its undo. */
    @Synchronized
    fun acknowledge(brush: WatchBrush, undo: Boolean, now: Long): Boolean = replaceBrushes(state.brushes.map {
        if (it.brush == brush && it.undo == undo && !it.acknowledged) it.copy(acknowledged = true, acknowledgedAt = now)
        else it
    })

    /**
     * Takes a brush back. [unsent] and still on the phone's list, it simply never
     * happened. Otherwise the phone is told, whether or not the brush got there.
     */
    @Synchronized
    fun takeBack(brush: WatchBrush, unsent: Boolean, listed: Boolean): Boolean {
        val entry = entry(brush)?.takeIf { !it.undo } ?: return false
        val known = listed || state.added.any { it.task.uid == brush.uid && it.task.id == brush.id }
        return if (unsent && !entry.acknowledged && known && !entry.overUndo) replaceBrushes(state.brushes - entry)
        else replaceBrushes(state.brushes.map {
            if (it == entry) it.copy(undo = true, acknowledged = false, acknowledgedAt = 0L) else it
        })
    }

    private val sending = mutableSetOf<WatchNewTask>()

    @Synchronized
    fun addTask(task: WatchNewTask, phone: String) = replace(state.copy(added = state.added + Added(task, phone)))

    @Synchronized
    fun waitingTasks() = state.added.filter { it.acknowledgedAt == 0L }.map { it.task }

    @Synchronized
    fun isWaitingTask(uid: String, id: String) = waitingTasks().any { it.uid == uid && it.id == id }

    /** Where to send it, or null when there is nothing to send. From here on it can't be taken off again. */
    @Synchronized
    fun startSending(task: WatchNewTask): String? =
        state.added.find { it.task == task && it.acknowledgedAt == 0L }?.phone?.also { sending += task }

    @Synchronized
    fun acknowledge(task: WatchNewTask, now: Long): Boolean =
        replace(state.copy(added = state.added.map { if (it.task == task) it.copy(acknowledgedAt = now) else it }))

    @Synchronized
    fun canTakeOff(task: WatchNewTask) = task !in sending && task in waitingTasks()

    /** Takes off a quick task the phone never heard about. */
    @Synchronized
    fun takeOff(task: WatchNewTask): Boolean =
        canTakeOff(task) && replace(state.copy(added = state.added.filterNot { it.task == task }))

    /** Forgets what the phone's list, written at [writtenAt], now says by itself. */
    @Synchronized
    fun settle(uid: String, rows: List<WatchTask>, writtenAt: Long, now: Long) {
        val receipts = rows.associate { it.id to it.lastWatchBrushAt }
        val today = dayOf(now)
        fun isOld(acknowledgedAt: Long) = writtenAt > acknowledgedAt + SETTLE_MS
        replace(State(
            state.brushes.filter { entry ->
                val receipt = receipts[entry.brush.id]
                when {
                    !entry.acknowledged -> true
                    entry.brush.uid != uid -> false
                    // The list was written before the phone had it.
                    receipt != null -> receipt < entry.brush.at
                    // Open again and yet not listed: gone from the phone since.
                    entry.undo -> !isOld(entry.acknowledgedAt)
                    else -> entry.brush.day == today
                }
            },
            state.added.filter {
                it.acknowledgedAt == 0L ||
                    (it.task.uid == uid && it.task.id !in receipts && !isOld(it.acknowledgedAt))
            },
        ))
    }

    /** The phone's list with what was done here on top. */
    @Synchronized
    fun over(uid: String, rows: List<WatchTask>): List<WatchTask> {
        val brushes = state.brushes.filter { it.brush.uid == uid }.associateBy { it.brush.id }
        val listed = rows.map { row ->
            val entry = brushes[row.id]
            if (entry == null) row else row.copy(done = !entry.undo, brush = entry.brush.takeIf { !entry.undo })
        }
        val ids = rows.mapTo(mutableSetOf()) { it.id }
        val kept = brushes.values.filter { it.brush.id !in ids && it.title.isNotBlank() }.map { it.row(done = !it.undo) }
        val added = state.added.filter { it.task.uid == uid && it.task.id !in ids && it.task.id !in brushes }
            .map { WatchTask(uid, it.phone, it.task.id, it.task.title, false, it.task.poi, it.task.poi) }
        return listed + kept + added
    }

    companion object {
        /** After an answer, the phone takes a moment to write a list that shows it. */
        internal const val SETTLE_MS = 60_000L

        internal fun dayOf(now: Long) = WatchBrush.dayOf(Calendar.getInstance().apply { timeInMillis = now })
    }
}
