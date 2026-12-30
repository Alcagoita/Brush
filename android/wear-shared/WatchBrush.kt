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
    fun shouldRecord(task: Map<String, Any>?): Boolean =
        task != null && task["kind"] != "keepsake" &&
            at > receipt(task)

    /**
     * Whether taking this brush back opens [task] again. Not when it was brushed
     * once more since, on the phone ([completedAt]) or on the watch.
     */
    fun shouldUndo(task: Map<String, Any>, completedAt: Long?): Boolean =
        task["done"] == true && (completedAt ?: 0L) <= at && receipt(task) <= at

    /** The receipt an undo leaves behind: if the brush itself arrives after it, it is ignored. */
    fun receiptAfterUndo(task: Map<String, Any>): Long = maxOf(at, receipt(task))

    private fun receipt(task: Map<String, Any>) = (task["lastWatchBrushAt"] as? Number)?.toLong() ?: 0L

    companion object {
        const val PATH = "/brush/mark-done"
        const val UNDO_PATH = "/brush/take-back"
        const val ACK = "ack"

        fun capture(uid: String, id: String, now: Calendar = Calendar.getInstance()): WatchBrush {
            return WatchBrush(uid, id, now.timeInMillis, dayOf(now), now.get(Calendar.HOUR_OF_DAY))
        }

        fun dayOf(now: Calendar): String =
            SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = now.timeZone }.format(now.time)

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
