package com.brush

import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable

class WearSyncModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        // Covers a suspended bridge and the gap before Today subscribes.
        val changedUsers = java.util.concurrent.ConcurrentHashMap.newKeySet<String>()
        /** "uid/task" for each task with a line painted on the watch (KAN-710). */
        val paintedTasks = java.util.concurrent.ConcurrentHashMap.newKeySet<String>()
        /** "uid/task" for each task deleted on the watch, with the day it was for, or blank. Kept until the app is done with it. */
        fun deletedTasks(context: Context) = context.getSharedPreferences("watchDeletes", Context.MODE_PRIVATE)
    }

    @ReactMethod
    fun takeWatchChange(uid: String, promise: Promise) {
        promise.resolve(changedUsers.remove(uid))
    }

    @ReactMethod
    fun takeWatchPaints(uid: String, promise: Promise) {
        val tasks = paintedTasks.filter { it.startsWith("$uid/") && paintedTasks.remove(it) }
        promise.resolve(Arguments.fromList(tasks.map { it.removePrefix("$uid/") }))
    }

    @ReactMethod
    fun getWatchDeletes(uid: String, promise: Promise) {
        val gone = Arguments.createArray()
        for ((key, date) in deletedTasks(reactContext).all) {
            if (!key.startsWith("$uid/")) continue
            gone.pushMap(Arguments.createMap().apply {
                putString("id", key.removePrefix("$uid/"))
                if (date is String && date.isNotEmpty()) putString("date", date)
            })
        }
        promise.resolve(gone)
    }

    @ReactMethod
    fun forgetWatchDelete(uid: String, id: String) {
        deletedTasks(reactContext).edit().remove("$uid/$id").apply()
    }

    override fun getName() = "WearSyncModule"

    @ReactMethod
    fun syncTasks(tasksJson: String, uid: String, promise: Promise) {
        // A successful put persists locally even when the watch is offline.
        try {
            val putDataReq = PutDataMapRequest.create("/brush/tasks").apply {
                dataMap.putString("tasks", tasksJson)
                dataMap.putString("uid", uid)
                dataMap.putLong("updatedAt", System.currentTimeMillis())
            }.asPutDataRequest().setUrgent()

            Wearable.getDataClient(reactContext).putDataItem(putDataReq)
                .addOnSuccessListener { promise.resolve(true) }
                .addOnFailureListener { promise.resolve(false) }
                .addOnCanceledListener { promise.resolve(false) }
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }
}
