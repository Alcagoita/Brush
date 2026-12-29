package com.brush.wear

import com.brush.sync.WatchBrush
import com.google.android.gms.wearable.DataMapItem
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import org.json.JSONArray

private const val PENDING_SYNC_TIMEOUT_MS = 5_000L

data class PhoneList(val uid: String, val phone: String, val json: String) {
    companion object {
        fun from(item: DataMapItem) = PhoneList(item.dataMap.getString("uid").orEmpty(),
            item.uri.host.orEmpty(), item.dataMap.getString("tasks") ?: "[]")
    }
}

data class WatchTask(
    val uid: String,
    val phone: String,
    val id: String,
    val title: String,
    val category: String,
    val done: Boolean,
    val pendingSync: Boolean = false,
    val lastWatchBrushAt: Long = 0L,
)

object TaskRepository {

    private val _tasks = MutableStateFlow<List<WatchTask>>(emptyList())
    val tasks: StateFlow<List<WatchTask>> = _tasks

    // Replaceable for unit tests — production uses Dispatchers.Default.
    internal var scope: CoroutineScope = CoroutineScope(Dispatchers.Default + SupervisorJob())

    @Volatile internal var queue: BrushQueue? = null

    @Synchronized
    fun brush(task: WatchTask): WatchBrush? {
        if (task.done || task !in tasks.value || task.uid.isBlank() || task.phone.isBlank()) return null
        val brush = WatchBrush.capture(task.uid, task.id)
        if (queue?.add(brush, task.phone) != true) return null
        _tasks.update { list -> list.map { if (it == task) it.copy(done = true) else it } }
        scope.launch {
            delay(PENDING_SYNC_TIMEOUT_MS)
            synchronized(this@TaskRepository) {
                if (queue?.phoneFor(brush) != null) {
                    _tasks.update { list -> list.map {
                        if (it.uid == brush.uid && it.id == brush.id) it.copy(pendingSync = true) else it
                    } }
                }
            }
        }
        return brush
    }

    private var latestUid: String? = null

    @Synchronized
    fun acknowledge(brush: WatchBrush): Boolean {
        val pending = queue ?: return false
        if (pending.phoneFor(brush) == null) return true
        // The list and the RPC reply can arrive in either order. A worker
        // started without the UI has no list, so retain the receipt then.
        val row = tasks.value.find { it.uid == brush.uid && it.id == brush.id }
        val removed = latestUid == brush.uid && row == null
        val undone = row != null && row.lastWatchBrushAt >= brush.at
        if (!pending.acknowledge(brush, removed || undone)) return false
        if (row == null) return true
        _tasks.update { tasks ->
            if (undone) tasks.map { if (it == row) it.copy(done = false, pendingSync = false) else it }
            else tasks - row
        }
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
        latestUid = list?.uid
        val tasks = if (list == null || list.uid.isBlank()) emptyList() else parseTasks(list)
        _tasks.value = queue?.reconcile(list?.uid.orEmpty(), tasks) ?: tasks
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
                        category = obj.optString("category", "personal"),
                        done     = obj.optBoolean("done", false),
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
