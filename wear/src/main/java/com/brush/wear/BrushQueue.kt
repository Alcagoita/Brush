package com.brush.wear

import com.brush.sync.WatchBrush
import org.json.JSONArray
import org.json.JSONObject

// Keep acknowledged tasks hidden from the last cached list until the phone
// publishes a list without them. Never treat a list update as a delivery receipt.
class BrushQueue(saved: String?, private val save: (String) -> Boolean) {
    private data class Entry(val brush: WatchBrush, val phone: String, val acknowledged: Boolean)
    private var entries = buildList {
        val array = JSONArray(saved ?: "[]")
        for (i in 0 until array.length()) {
            val item = array.getJSONObject(i)
            val brush = WatchBrush.decode(item.getString("brush")) ?: continue
            add(Entry(brush, item.getString("phone"), item.getBoolean("ack")))
        }
    }

    private fun replace(next: List<Entry>): Boolean {
        if (next == entries) return true
        val json = JSONArray()
        next.forEach { json.put(JSONObject().put("brush", it.brush.encode())
            .put("phone", it.phone).put("ack", it.acknowledged)) }
        if (!save(json.toString())) return false
        entries = next
        return true
    }

    @Synchronized
    fun add(brush: WatchBrush, phone: String): Boolean =
        entries.none { it.brush.uid == brush.uid && it.brush.id == brush.id } &&
            replace(entries + Entry(brush, phone, false))

    @Synchronized
    fun waiting() = entries.filterNot { it.acknowledged }.map { it.brush }

    @Synchronized
    fun phoneFor(brush: WatchBrush) = entries.find { it.brush == brush && !it.acknowledged }?.phone

    @Synchronized
    fun acknowledge(brush: WatchBrush, removed: Boolean) =
        replace(entries.mapNotNull {
            when {
                it.brush != brush -> it
                removed -> null
                else -> it.copy(acknowledged = true)
            }
        })

    @Synchronized
    fun reconcile(uid: String, tasks: List<WatchTask>): List<WatchTask> {
        val ids = tasks.map { it.id }.toSet()
        replace(entries.filter { !it.acknowledged || (it.brush.uid == uid && it.brush.id in ids) })
        val matching = entries.filter { it.brush.uid == uid }.associateBy { it.brush.id }
        return tasks.mapNotNull { task ->
            val entry = matching[task.id] ?: return@mapNotNull task
            if (entry.acknowledged) null else task.copy(done = true, pendingSync = true)
        }
    }
}
