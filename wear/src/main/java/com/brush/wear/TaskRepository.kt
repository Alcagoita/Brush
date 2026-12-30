package com.brush.wear

import com.brush.sync.WatchBrush
import com.brush.sync.WatchNewTask
import com.google.android.gms.wearable.DataMapItem
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import org.json.JSONArray

data class PhoneList(val uid: String, val phone: String, val json: String, val writtenAt: Long = 0L) {
    companion object {
        fun from(item: DataMapItem) = PhoneList(item.dataMap.getString("uid").orEmpty(),
            item.uri.host.orEmpty(), item.dataMap.getString("tasks") ?: "[]",
            item.dataMap.getLong("updatedAt"))
    }
}

/** A place and how far it is, written as the phone writes it. */
data class WatchPlace(val name: String, val distance: String)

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
)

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
        latest = list
        rows = if (list == null || list.uid.isBlank()) emptyList() else parseTasks(list)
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
                    )
                )
            }
        }.onFailure { e ->
            android.util.Log.e("TaskRepository", "Failed to parse task JSON: ${e.message}")
        }
        return list
    }
}
