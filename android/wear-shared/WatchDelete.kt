package com.brush.sync

import org.json.JSONObject

/** A task deleted on the watch, after it asked (KAN-710). */
data class WatchDelete(val uid: String, val id: String) {
    fun encode(): String = JSONObject().put("uid", uid).put("id", id).toString()

    fun belongsTo(currentUid: String?) = uid == currentUid

    /** Not one that was brushed meanwhile: the brush counts. Nor a day out kept as a memory. */
    fun shouldDelete(task: Map<String, Any>?): Boolean =
        task != null && task["done"] != true && task["kind"] != "keepsake"

    companion object {
        const val PATH = "/brush/delete-task"

        fun decode(json: String): WatchDelete? = runCatching {
            val data = JSONObject(json)
            val delete = WatchDelete(data.get("uid") as String, data.get("id") as String)
            require(delete.uid.isNotBlank() && '/' !in delete.uid)
            require(delete.id.isNotBlank() && '/' !in delete.id && delete.id !in listOf(".", ".."))
            delete
        }.getOrNull()
    }
}
