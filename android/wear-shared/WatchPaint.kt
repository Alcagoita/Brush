package com.brush.sync

import org.json.JSONObject

/** One thing on a task's list, painted on the watch or taken back (KAN-710). Never the whole list. */
data class WatchPaint(val uid: String, val task: String, val line: String, val painted: Boolean, val at: Long) {
    fun encode(): String = JSONObject().put("uid", uid).put("task", task).put("line", line)
        .put("painted", painted).put("at", at).toString()

    fun belongsTo(currentUid: String?) = uid == currentUid

    /**
     * Whether this is news for [task]. Not when the line is gone, or was changed later
     * elsewhere, or this was here before. A task brushed meanwhile still gets it: an
     * undo then brings it back with its lines as they were.
     */
    fun shouldRecord(task: Map<String, Any>?): Boolean {
        val held = (task?.get("list") as? Map<*, *>)?.get(line) as? Map<*, *> ?: return false
        if ((held["text"] as? String).isNullOrBlank()) return false
        return at > ((held["paintedAt"] as? Number)?.toLong() ?: 0L)
    }

    companion object {
        const val PATH = "/brush/paint-line"
        private val ID = Regex("[A-Za-z0-9_-]{1,60}")

        fun decode(json: String): WatchPaint? = runCatching {
            val data = JSONObject(json)
            val paint = WatchPaint(data.get("uid") as String, data.get("task") as String,
                data.get("line") as String, data.getBoolean("painted"), data.getLong("at"))
            require(paint.uid.isNotBlank() && '/' !in paint.uid)
            require(paint.task.isNotBlank() && '/' !in paint.task && paint.task !in listOf(".", ".."))
            require(paint.line.matches(ID))
            require(paint.at in 1..253402300799999L)
            paint
        }.getOrNull()
    }
}
