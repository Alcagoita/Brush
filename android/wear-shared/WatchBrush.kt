package com.brush.sync

import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

data class WatchBrush(val uid: String, val id: String, val at: Long, val day: String, val hour: Int) {
    fun encode(): String = JSONObject().put("uid", uid).put("id", id).put("at", at)
        .put("day", day).put("hour", hour).toString()

    fun belongsTo(currentUid: String?) = uid == currentUid

    // Keep the receipt on the task through a phone undo. Losing the reply must
    // never make a retry brush it a second time.
    fun shouldApply(task: Map<String, Any>?): Boolean =
        task != null && task["kind"] != "keepsake" && task["done"] != true &&
            at > ((task["lastWatchBrushAt"] as? Number)?.toLong() ?: 0L)

    companion object {
        const val PATH = "/brush/mark-done"
        const val ACK = "ack"

        fun capture(uid: String, id: String, now: Calendar = Calendar.getInstance()): WatchBrush {
            val date = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = now.timeZone }
            return WatchBrush(uid, id, now.timeInMillis, date.format(now.time), now.get(Calendar.HOUR_OF_DAY))
        }

        fun decode(json: String): WatchBrush? = runCatching {
            val data = JSONObject(json)
            val brush = WatchBrush(data.get("uid") as String, data.get("id") as String,
                data.getLong("at"), data.get("day") as String, data.getInt("hour"))
            require(brush.uid.isNotBlank() && '/' !in brush.uid)
            require(brush.id.isNotBlank() && '/' !in brush.id && brush.id !in listOf(".", ".."))
            require(brush.hour in 0..23 && brush.at in 1..253402300799999L)
            require(brush.day.matches(Regex("[0-9]{4}-[0-9]{2}-[0-9]{2}")))
            val local = SimpleDateFormat("yyyy-MM-dd HH", Locale.US).apply {
                isLenient = false
                timeZone = java.util.TimeZone.getTimeZone("UTC")
            }.parse("${brush.day} ${brush.hour}")!!
            // Allow all UTC offsets and the minutes omitted from the local hour.
            require(local.time - brush.at in -13 * 3600000L..14 * 3600000L)
            brush
        }.getOrNull()
    }
}
