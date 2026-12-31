package com.brush.wear

import com.brush.sync.WatchBrush
import com.brush.sync.WatchDelete
import com.brush.sync.WatchNewTask
import com.brush.sync.WatchPaint
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * What was done on this watch: brushes, brushes taken back, quick tasks, things
 * painted on a list, and tasks deleted.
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
        val title: String, val icon: String?, val kind: String?, val list: List<WatchLine> = emptyList(),
        /** Taken back. The phone may or may not have had the brush. */
        val undo: Boolean = false,
        /** It took the place of an undo the phone may not have had yet. */
        val overUndo: Boolean = false,
        val acknowledgedAt: Long = 0L,
    ) {
        fun row(done: Boolean) = WatchTask(brush.uid, phone, brush.id, title, done, icon, kind,
            brush = brush.takeIf { done }, list = list)
    }
    /** [sent]: it may have reached the phone, even with no answer. */
    private data class Added(
        val task: WatchNewTask, val phone: String, val acknowledgedAt: Long = 0L, val sent: Boolean = false,
    )
    /** The latest change to one line. */
    private data class Painted(val paint: WatchPaint, val phone: String, val acknowledgedAt: Long = 0L)
    /** A task whose list was painted to the end and not left yet: leaving is what marks it done. */
    private data class Finished(val uid: String, val id: String)
    private data class Deleted(val delete: WatchDelete, val phone: String, val acknowledgedAt: Long = 0L)
    private data class State(
        val brushes: List<Entry>, val added: List<Added>,
        val paints: List<Painted> = emptyList(), val finished: Finished? = null,
        val deleted: List<Deleted> = emptyList(),
    )

    private var state = JSONArray(saved ?: "[]").let { array ->
        val items = List(array.length()) { array.getJSONObject(it) }
        State(
            items.mapNotNull { item ->
                val brush = WatchBrush.decode(item.optString("brush")) ?: return@mapNotNull null
                Entry(brush, item.getString("phone"), item.getBoolean("ack"), item.optString("title"),
                    item.optString("icon").ifBlank { null }, item.optString("kind").ifBlank { null },
                    WatchLine.read(item.optJSONArray("list")),
                    item.optBoolean("undo"), item.optBoolean("overUndo"), item.optLong("ackAt"))
            },
            items.mapNotNull { item ->
                val task = WatchNewTask.decode(item.optString("new")) ?: return@mapNotNull null
                Added(task, item.getString("phone"), item.optLong("ackAt"), item.optBoolean("sent"))
            },
            items.mapNotNull { item ->
                val paint = WatchPaint.decode(item.optString("paint")) ?: return@mapNotNull null
                Painted(paint, item.getString("phone"), item.optLong("ackAt"))
            },
            items.find { it.has("finished") }?.let { Finished(it.getString("uid"), it.getString("finished")) },
            items.mapNotNull { item ->
                val delete = WatchDelete.decode(item.optString("delete")) ?: return@mapNotNull null
                Deleted(delete, item.getString("phone"), item.optLong("ackAt"))
            },
        )
    }

    private fun replace(next: State): Boolean {
        if (next == state) return true
        val json = JSONArray()
        next.brushes.forEach { json.put(JSONObject().put("brush", it.brush.encode()).put("phone", it.phone)
            .put("ack", it.acknowledged).put("title", it.title).put("icon", it.icon).put("kind", it.kind)
            .put("list", WatchLine.write(it.list)).put("undo", it.undo).put("overUndo", it.overUndo).put("ackAt", it.acknowledgedAt)) }
        next.added.forEach { json.put(JSONObject().put("new", it.task.encode()).put("phone", it.phone)
            .put("ackAt", it.acknowledgedAt).put("sent", it.sent)) }
        next.paints.forEach { json.put(JSONObject().put("paint", it.paint.encode()).put("phone", it.phone)
            .put("ackAt", it.acknowledgedAt)) }
        next.deleted.forEach { json.put(JSONObject().put("delete", it.delete.encode()).put("phone", it.phone)
            .put("ackAt", it.acknowledgedAt)) }
        next.finished?.let { json.put(JSONObject().put("finished", it.id).put("uid", it.uid)) }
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
        return replace(state.copy(
            brushes = state.brushes - setOfNotNull(before) +
                Entry(brush, task.phone, false, task.title, task.icon, task.kind, task.list,
                    overUndo = before?.acknowledged == false),
            finished = state.finished?.takeUnless { it.uid == brush.uid && it.id == brush.id },
        ))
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

    @Synchronized
    fun addTask(task: WatchNewTask, phone: String) = replace(state.copy(added = state.added + Added(task, phone)))

    @Synchronized
    fun waitingTasks() = state.added.filter { it.acknowledgedAt == 0L }.map { it.task }

    @Synchronized
    fun isWaitingTask(uid: String, id: String) = waitingTasks().any { it.uid == uid && it.id == id }

    /**
     * Where to send it, or null when there is nothing to send, or that couldn't be noted.
     * From here on it can't be taken off again, also after a restart.
     */
    @Synchronized
    fun startSending(task: WatchNewTask): String? {
        val new = state.added.find { it.task == task && it.acknowledgedAt == 0L } ?: return null
        val noted = replace(state.copy(added = state.added.map { if (it == new) it.copy(sent = true) else it }))
        return new.phone.takeIf { noted }
    }

    @Synchronized
    fun acknowledge(task: WatchNewTask, now: Long): Boolean =
        replace(state.copy(added = state.added.map { if (it.task == task) it.copy(acknowledgedAt = now) else it }))

    @Synchronized
    fun canTakeOff(task: WatchNewTask) = state.added.any { it.task == task && !it.sent && it.acknowledgedAt == 0L }

    /** Takes off a quick task the phone never heard about. */
    @Synchronized
    fun takeOff(task: WatchNewTask): Boolean =
        canTakeOff(task) && replace(state.copy(added = state.added.filterNot { it.task == task }))

    /** Saves a line painted or taken back. [finished]: with it, everything on that list is painted. */
    @Synchronized
    fun paint(paint: WatchPaint, phone: String, finished: Boolean): Boolean {
        val list = Finished(paint.uid, paint.task)
        return replace(state.copy(
            paints = state.paints.filterNot { it.paint.isSameLine(paint) } + Painted(paint, phone),
            finished = if (finished) list else state.finished?.takeUnless { it == list },
        ))
    }

    private fun WatchPaint.isSameLine(other: WatchPaint) = uid == other.uid && task == other.task && line == other.line

    @Synchronized
    fun waitingPaints() = state.paints.filter { it.acknowledgedAt == 0L }.map { it.paint }

    /** What is still to be sent about the line of [paint]: a later change may have taken its place. */
    @Synchronized
    fun newest(paint: WatchPaint) = waitingPaints().find { it.isSameLine(paint) }

    /** Where to send it, or null once the phone has it, or the line was changed again since. */
    @Synchronized
    fun phoneFor(paint: WatchPaint) = state.paints.find { it.paint == paint && it.acknowledgedAt == 0L }?.phone

    @Synchronized
    fun acknowledge(paint: WatchPaint, now: Long): Boolean =
        replace(state.copy(paints = state.paints.map { if (it.paint == paint) it.copy(acknowledgedAt = now) else it }))

    /**
     * Deletes a task, with whatever was done to it here. The phone never hears of a
     * quick task it was not told about.
     */
    @Synchronized
    fun delete(delete: WatchDelete, phone: String): Boolean {
        fun isIt(uid: String, id: String) = uid == delete.uid && id == delete.id
        val new = state.added.find { isIt(it.task.uid, it.task.id) }
        val rest = state.copy(
            paints = state.paints.filterNot { isIt(it.paint.uid, it.paint.task) },
            finished = state.finished?.takeUnless { isIt(it.uid, it.id) },
        )
        return replace(
            if (new != null && canTakeOff(new.task)) rest.copy(added = rest.added - new,
                brushes = rest.brushes.filterNot { isIt(it.brush.uid, it.brush.id) })
            else rest.copy(deleted = rest.deleted.filterNot { it.delete == delete } + Deleted(delete, phone)),
        )
    }

    @Synchronized
    fun waitingDeletes() = state.deleted.filter { it.acknowledgedAt == 0L }.map { it.delete }

    @Synchronized
    fun phoneFor(delete: WatchDelete) = state.deleted.find { it.delete == delete && it.acknowledgedAt == 0L }?.phone

    /** Told in order: the phone must have the task, and any brush taken back, before it can be deleted there. */
    @Synchronized
    fun isTooEarly(delete: WatchDelete) = isWaitingTask(delete.uid, delete.id) ||
        waiting().any { it.uid == delete.uid && it.id == delete.id }

    /** Whatever else was kept about the task has done its job. */
    @Synchronized
    fun acknowledge(delete: WatchDelete, now: Long): Boolean = replace(state.copy(
        deleted = state.deleted.map { if (it.delete == delete) it.copy(acknowledgedAt = now) else it },
        brushes = state.brushes.filterNot { it.brush.uid == delete.uid && it.brush.id == delete.id },
        added = state.added.filterNot { it.task.uid == delete.uid && it.task.id == delete.id },
    ))

    /** The task whose list the app closed on with everything painted. */
    @Synchronized
    fun finished(uid: String) = state.finished?.takeIf { it.uid == uid }?.id

    /** Its list was opened with everything painted already: leaving it marks it done too. */
    @Synchronized
    fun markFinished(uid: String, id: String) { replace(state.copy(finished = Finished(uid, id))) }

    @Synchronized
    fun forgetFinished() { replace(state.copy(finished = null)) }

    /** Forgets what the phone's list, written at [writtenAt], now says by itself. */
    @Synchronized
    fun settle(uid: String, rows: List<WatchTask>, writtenAt: Long, now: Long) {
        val receipts = rows.associate { it.id to it.lastWatchBrushAt }
        val today = dayOf(now)
        val listed = rows.associateBy { it.id }
        fun isOld(acknowledgedAt: Long) = writtenAt > acknowledgedAt + SETTLE_MS
        replace(state.copy(
            brushes = state.brushes.filter { entry ->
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
            added = state.added.filter {
                it.acknowledgedAt == 0L ||
                    (it.task.uid == uid && it.task.id !in receipts && !isOld(it.acknowledgedAt))
            },
            // These two go by what the list says, never by comparing the phone's clock with the watch's.
            paints = state.paints.filter {
                val task = listed[it.paint.task]
                it.acknowledgedAt == 0L || (it.paint.uid == uid && task != null && (task.listOmitted ||
                    task.list.any { line -> line.id == it.paint.line && line.paintedAt < it.paint.at }))
            },
            deleted = state.deleted.filter {
                it.acknowledgedAt == 0L || (it.delete.uid == uid && it.delete.id in listed)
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
        val paints = state.paints.map { it.paint }.filter { it.uid == uid }.groupBy { it.task }
        val deleted = state.deleted.filter { it.delete.uid == uid }.mapTo(mutableSetOf()) { it.delete.id }
        return (listed + kept + added).filterNot { it.id in deleted }.map { row -> paints[row.id]?.let { row.copy(list = row.list.with(it)) } ?: row }
    }

    /** The newest change to a line wins, here or on the phone. */
    private fun List<WatchLine>.with(paints: List<WatchPaint>) = map { line ->
        val paint = paints.find { it.line == line.id && it.at >= line.paintedAt }
        if (paint == null) line else line.copy(painted = paint.painted, paintedAt = paint.at)
    }

    companion object {
        /** After an answer, the phone takes a moment to write a list that shows it. */
        internal const val SETTLE_MS = 60_000L

        internal fun dayOf(now: Long) = WatchBrush.dayOf(Calendar.getInstance().apply { timeInMillis = now })
    }
}
