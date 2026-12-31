package com.brush.wear

import com.brush.sync.WatchBrush
import com.brush.sync.WatchDelete
import com.brush.sync.WatchNewTask
import com.brush.sync.WatchPaint
import com.google.android.gms.wearable.DataMapItem
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import org.json.JSONArray
import org.json.JSONObject

data class PhoneList(val uid: String, val phone: String, val json: String, val writtenAt: Long = 0L) {
    companion object {
        fun from(item: DataMapItem) = PhoneList(item.dataMap.getString("uid").orEmpty(),
            item.uri.host.orEmpty(), item.dataMap.getString("tasks") ?: "[]",
            item.dataMap.getLong("updatedAt"))
    }
}

/** A place and how far it is, written as the phone writes it. */
data class WatchPlace(val name: String, val distance: String)

/** One thing on a task's list (KAN-710), in the phone's order. */
data class WatchLine(val id: String, val text: String, val painted: Boolean = false, val paintedAt: Long = 0L) {
    companion object {
        fun read(lines: JSONArray?) = List(lines?.length() ?: 0) { i ->
            lines!!.getJSONObject(i).let {
                WatchLine(it.getString("id"), it.getString("text"), it.optBoolean("painted"), it.optLong("paintedAt"))
            }
        }

        fun write(lines: List<WatchLine>) = JSONArray(lines.map {
            JSONObject().put("id", it.id).put("text", it.text).put("painted", it.painted).put("paintedAt", it.paintedAt)
        })
    }
}

data class WatchTask(
    val uid: String,
    val phone: String,
    val id: String,
    val title: String,
    val done: Boolean,
    /** Which of the app's icons to draw, null for a task without a place. */
    val icon: String? = null,
    /** Its kind of place: one quick task for each at a time. */
    val kind: String? = null,
    /** Places close by that fit it, nearest first, and when the phone found them. */
    val places: List<WatchPlace> = emptyList(),
    /** The nearest one is at the user's feet, not just close. */
    val near: Boolean = false,
    val nearAt: Long = 0L,
    val lastWatchBrushAt: Long = 0L,
    /** The brush made on this watch, while the task is painted here. */
    val brush: WatchBrush? = null,
    /** The things on it. Empty for a task without a list, or from a phone that doesn't send them. */
    val list: List<WatchLine> = emptyList(),
    /** It has a list, but there was no room to send it: [list] is then the last one known. */
    val listOmitted: Boolean = false,
    /** What was seen on a task that stays open for a walk (KAN-708), marked on the phone. Only to read. */
    val seen: List<String> = emptyList(),
) {
    /** What there still is to get. */
    val openLines get() = list.filterNot { it.painted }
    val allPainted get() = list.isNotEmpty() && list.all { it.painted }
}

object TaskRepository {

    private val _tasks = MutableStateFlow<List<WatchTask>>(emptyList())
    val tasks: StateFlow<List<WatchTask>> = _tasks

    /** The account the list belongs to: null until it is read, blank when signed out. */
    private val _owner = MutableStateFlow<String?>(null)
    val owner: StateFlow<String?> = _owner

    @Volatile internal var queue: BrushQueue? = null

    private var latest: PhoneList? = null
    private var rows: List<WatchTask> = emptyList()

    private fun show(now: Long = System.currentTimeMillis()) {
        val list = latest ?: return
        queue?.settle(list.uid, rows, list.writtenAt, now)
        _tasks.value = if (list.uid.isBlank()) emptyList() else queue?.over(list.uid, rows) ?: rows
    }

    @Synchronized
    fun brush(task: WatchTask): WatchBrush? {
        if (task.done || task !in tasks.value || task.uid.isBlank() || task.phone.isBlank()) return null
        val brush = WatchBrush.capture(task.uid, task.id)
        if (queue?.add(brush, task) != true) return null
        show()
        return brush
    }

    /** Takes a brush back. Nothing is sent before [undoMs] is over, so until then the phone need not know. */
    @Synchronized
    fun unbrush(brush: WatchBrush, undoMs: Long, now: Long = System.currentTimeMillis()): Boolean {
        val listed = latest?.uid == brush.uid && rows.any { it.id == brush.id }
        if (queue?.takeBack(brush, unsent = now < brush.at + undoMs, listed = listed) != true) return false
        show(now)
        return true
    }

    @Synchronized
    fun acknowledge(brush: WatchBrush, undo: Boolean = false, now: Long = System.currentTimeMillis()): Boolean {
        // The list and the RPC reply can arrive in either order. A worker
        // started without the UI has no list, so the receipt stays until there is one.
        if (queue?.acknowledge(brush, undo, now) != true) return false
        show(now)
        return true
    }

    /** Paints one line, or takes its paint off. Saved here at once, sent when the phone can be reached. */
    @Synchronized
    fun paint(taskId: String, lineId: String, painted: Boolean, now: Long = System.currentTimeMillis()): WatchPaint? {
        val task = tasks.value.find { it.id == taskId && !it.done && it.uid.isNotBlank() && it.phone.isNotBlank() } ?: return null
        val line = task.list.find { it.id == lineId && it.painted != painted } ?: return null
        // This is the newest change, even when the phone's clock is ahead.
        val paint = WatchPaint(task.uid, taskId, lineId, painted, maxOf(now, line.paintedAt + 1))
        if (queue?.paint(paint, task.phone, finished = painted && task.openLines == listOf(line)) != true) return null
        show(now)
        return paint
    }

    @Synchronized
    fun acknowledge(paint: WatchPaint, now: Long = System.currentTimeMillis()): Boolean {
        if (queue?.acknowledge(paint, now) != true) return false
        show(now)
        return true
    }

    /** Deletes a waiting task. False when it could not be saved: then it stays. */
    @Synchronized
    fun delete(taskId: String): Boolean {
        val task = tasks.value.find { it.id == taskId && !it.done && it.uid.isNotBlank() && it.phone.isNotBlank() } ?: return false
        if (queue?.delete(WatchDelete(task.uid, taskId), task.phone) != true) return false
        show()
        return true
    }

    @Synchronized
    fun acknowledge(delete: WatchDelete, now: Long = System.currentTimeMillis()): Boolean {
        if (queue?.acknowledge(delete, now) != true) return false
        show(now)
        return true
    }

    /** The task to mark done now: the app closed on its list with everything painted. */
    @Synchronized
    fun finished(): WatchTask? {
        val id = queue?.finished(latest?.uid ?: return null) ?: return null
        val task = tasks.value.find { it.id == id && !it.done && it.allPainted }
        // Brushed or deleted on the phone since, or with something new to get.
        val isUnknown = tasks.value.any { it.id == id && !it.done && it.listOmitted && it.list.isEmpty() }
        if (task == null && !isUnknown) queue?.forgetFinished()
        return task
    }

    /** A task's list was opened. If the app closes now, [finished] has to know. */
    @Synchronized
    fun opened(taskId: String) {
        tasks.value.find { it.id == taskId && !it.done && it.allPainted }?.let { queue?.markFinished(it.uid, it.id) }
    }

    /** A quick task: only a kind of place, and only when nothing of that kind is waiting. */
    @Synchronized
    fun addTask(kind: String, title: String): WatchNewTask? {
        val list = latest?.takeIf { it.uid.isNotBlank() && it.phone.isNotBlank() } ?: return null
        if (tasks.value.any { !it.done && it.kind == kind }) return null
        val task = WatchNewTask.make(list.uid, title, kind)
        if (queue?.addTask(task, list.phone) != true) return null
        show()
        return task
    }

    @Synchronized
    fun takeOff(task: WatchNewTask): Boolean {
        if (queue?.takeOff(task) != true) return false
        show()
        return true
    }

    @Synchronized
    fun acknowledge(task: WatchNewTask, now: Long = System.currentTimeMillis()): Boolean {
        if (queue?.acknowledge(task, now) != true) return false
        show(now)
        return true
    }

    // A live update (including sign-out) wins over an older read still in flight.
    private var revision = 0L

    @Synchronized
    fun restoreStoredTasks(read: ((PhoneList?) -> Unit) -> Unit) {
        val startedAt = ++revision
        read { stored ->
            synchronized(this) {
                if (revision == startedAt) update(stored)
            }
        }
    }

    @Synchronized
    fun update(list: PhoneList?) {
        revision++
        val before = if (list?.uid == latest?.uid) rows.associateBy { it.id } else emptyMap()
        latest = list
        rows = if (list == null || list.uid.isBlank()) emptyList() else parseTasks(list).map {
            if (it.listOmitted) it.copy(list = before[it.id]?.list.orEmpty()) else it
        }
        if (list == null) _tasks.value = emptyList() else show()
        _owner.value = list?.uid.orEmpty()
    }

    private fun parseTasks(source: PhoneList): List<WatchTask> {
        val list = mutableListOf<WatchTask>()
        runCatching {
            val arr = JSONArray(source.json)
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                list.add(
                    WatchTask(
                        uid = source.uid,
                        phone = source.phone,
                        id       = obj.getString("id"),
                        title    = obj.getString("title"),
                        done     = obj.optBoolean("done", false),
                        icon     = obj.optString("icon").ifBlank { null },
                        kind     = obj.optString("kind").ifBlank { null },
                        places   = obj.optJSONArray("places").let { names ->
                            List(names?.length() ?: 0) { i ->
                                names!!.getJSONObject(i).let { WatchPlace(it.getString("name"), it.getString("distance")) }
                            }
                        },
                        near     = obj.optBoolean("near", false),
                        nearAt   = obj.optLong("nearAt", 0L),
                        lastWatchBrushAt = obj.optLong("lastWatchBrushAt", 0L),
                        list     = WatchLine.read(obj.optJSONArray("list")),
                        listOmitted = obj.optBoolean("listOmitted", false),
                        seen     = obj.optJSONArray("seen").let { names -> List(names?.length() ?: 0) { names!!.getString(it) } },
                    )
                )
            }
        }.onFailure { e ->
            android.util.Log.e("TaskRepository", "Failed to parse task JSON: ${e.message}")
        }
        return list
    }
}
