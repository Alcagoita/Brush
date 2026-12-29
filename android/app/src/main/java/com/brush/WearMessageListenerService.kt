package com.brush

import com.brush.sync.WatchBrush
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.WearableListenerService
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import java.util.Date

class WearMessageListenerService : WearableListenerService() {
    override fun onRequest(nodeId: String, path: String, data: ByteArray): Task<ByteArray> {
        val ack = WatchBrush.ACK.toByteArray()
        val brush = WatchBrush.decode(data.decodeToString())
        if (path != WatchBrush.PATH || brush == null ||
            !brush.belongsTo(FirebaseAuth.getInstance().currentUser?.uid)) {
            return Tasks.forResult(ack)
        }

        val db = FirebaseFirestore.getInstance()
        val user = db.collection("users").document(brush.uid)
        val ref = user.collection("tasks").document(brush.id)
        // Firestore retries concurrent edits. A failed transaction fails the RPC,
        // so the watch keeps the original brush even when the phone is offline.
        return db.runTransaction { tx ->
            val task = tx.get(ref).data
            if (task == null || !brush.shouldRecord(task)) return@runTransaction false
            if (task["done"] == true) {
                // A lost reply must not reapply this brush after a phone undo.
                tx.update(ref, "lastWatchBrushAt", brush.at)
                return@runTransaction false
            }
            val patch = mutableMapOf<String, Any>(
                "done" to true,
                "completedAt" to Timestamp(Date(brush.at)),
                "completedHour" to brush.hour,
                "lastWatchBrushAt" to brush.at,
            )
            // A watch brush carries no location or trip facts.
            for (key in listOf("completedPlaceId", "completedPlaceName", "completedPoiType",
                "completedFood", "strokeFromHomeM", "strokeApartM", "completedTripId")) {
                patch[key] = FieldValue.delete()
            }
            if (task["countedOn"] == null) {
                patch["countedOn"] = brush.day
                tx.set(user.collection("brushDays").document(brush.day),
                    mapOf("date" to brush.day, "count" to FieldValue.increment(1L)), SetOptions.merge())
            }
            tx.update(ref, patch)
            true
        }.onSuccessTask { changed ->
            if (changed) {
                WearSyncModule.changedUsers.add(brush.uid)
                (application as MainApplication).reactHost.currentReactContext
                    ?.emitDeviceEvent("BrushWatchChanged", brush.uid)
            }
            Tasks.forResult(ack)
        }
    }
}
