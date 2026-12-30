package com.brush.sync

import org.json.JSONObject
import java.util.UUID

/** A quick task made on the watch (KAN-702). The watch names it, so sending it twice never makes two. */
data class WatchNewTask(val uid: String, val id: String, val title: String, val poi: String, val at: Long) {
    fun encode(): String = JSONObject().put("uid", uid).put("id", id).put("title", title)
        .put("poi", poi).put("at", at).toString()

    fun belongsTo(currentUid: String?) = uid == currentUid

    companion object {
        const val PATH = "/brush/new-task"

        fun make(uid: String, title: String, poi: String, at: Long = System.currentTimeMillis()) =
            WatchNewTask(uid, UUID.randomUUID().toString().replace("-", "").take(20), title, poi, at)

        fun decode(json: String): WatchNewTask? = runCatching {
            val data = JSONObject(json)
            val task = WatchNewTask(data.get("uid") as String, data.get("id") as String,
                data.get("title") as String, data.get("poi") as String, data.getLong("at"))
            require(task.uid.isNotBlank() && '/' !in task.uid)
            require(task.id.matches(Regex("[0-9a-zA-Z]{20}")))
            require(task.title.isNotBlank() && task.title.length <= 100)
            require(task.poi.matches(Regex("[a-z_]{1,40}")))
            require(task.at in 1..253402300799999L)
            task
        }.getOrNull()
    }
}
