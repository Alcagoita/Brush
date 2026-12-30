package com.brush

import com.brush.sync.WatchBrush
import com.brush.sync.WatchNewTask
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.WearableListenerService
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import com.google.firebase.firestore.Source
import java.util.Date
import java.util.concurrent.TimeUnit

class WearMessageListenerService : WearableListenerService() {
    override fun onRequest(nodeId: String, path: String, data: ByteArray): Task<ByteArray> {
        val json = data.decodeToString()
        val uid = FirebaseAuth.getInstance().currentUser?.uid
        val brush = WatchBrush.decode(json)
        return when (path) {
            // A brush for an account no longer signed in is let go (KAN-659).
            WatchBrush.PATH -> brush?.takeIf { it.belongsTo(uid) }?.let { answer(it.uid, record(it)) }
            WatchBrush.UNDO_PATH -> brush?.let { if (it.belongsTo(uid)) answer(it.uid, takeBack(it)) else notNow() }
            WatchNewTask.PATH -> WatchNewTask.decode(json)
                ?.let { if (it.belongsTo(uid)) answer(it.uid, add(it)) else notNow() }
            else -> null
        // Nothing this phone could ever save: the watch can let it go.
        } ?: Tasks.forResult(WatchBrush.ACK.toByteArray())
    }

    /** Its account isn't signed in here. Anything but an ACK keeps it on the watch, which tries again. */
    private fun notNow(): Task<ByteArray> = Tasks.forResult(ByteArray(0))

    /** Tells the watch it is saved, and the app that the list changed. A failure here keeps it on the watch. */
    private fun answer(uid: String, saved: Task<Boolean>): Task<ByteArray> = saved.onSuccessTask { changed ->
        if (changed) {
            WearSyncModule.changedUsers.add(uid)
            (application as MainApplication).reactHost.currentReactContext
                ?.emitDeviceEvent("BrushWatchChanged", uid)
        }
        Tasks.forResult(WatchBrush.ACK.toByteArray())
    }

    private fun userOf(uid: String) = FirebaseFirestore.getInstance().collection("users").document(uid)

    /** The same task the add sheet makes (`addTask`), when only the kind of place was chosen. */
    private fun add(new: WatchNewTask): Task<Boolean> {
        val ref = userOf(new.uid).collection("tasks").document(new.id)
        return FirebaseFirestore.getInstance().runTransaction { tx ->
            // Already here: only the reply was lost.
            if (tx.get(ref).exists()) return@runTransaction false
            tx.set(ref, mapOf(
                "title" to new.title,
                "category" to "personal",
                "done" to false,
                "poi" to new.poi,
                "createdAt" to Timestamp(Date(new.at)),
            ))
            true
        }
    }

    /**
     * The same as an undo on the phone (`setTaskDone(..., false)`), the day's count included.
     * An undo made on the phone and still waiting to be sent goes first, and the phone's copy is
     * brought up to date after, so the two never both take the task off the day's count.
     */
    private fun takeBack(brush: WatchBrush): Task<Boolean> {
        val db = FirebaseFirestore.getInstance()
        val user = userOf(brush.uid)
        val ref = user.collection("tasks").document(brush.id)
        // Offline this runs out, and the watch tries again.
        return Tasks.withTimeout(db.waitForPendingWrites(), 20, TimeUnit.SECONDS).onSuccessTask { db.runTransaction { tx ->
            val task = tx.get(ref).data ?: return@runTransaction false
            val patch = mutableMapOf<String, Any>("lastWatchBrushAt" to brush.receiptAfterUndo(task))
            if (brush.shouldUndo(task, (task["completedAt"] as? Timestamp)?.toDate()?.time)) {
                patch["done"] = false
                for (key in COMPLETED + BRUSH_FACTS) patch[key] = FieldValue.delete()
                (task["countedOn"] as? String)?.let { day ->
                    patch["countedOn"] = FieldValue.delete()
                    tx.set(user.collection("brushDays").document(day),
                        mapOf("date" to day, "count" to FieldValue.increment(-1L)), SetOptions.merge())
                }
            }
            tx.update(ref, patch)
            true
        } }.onSuccessTask { changed ->
            // Saved already, so a failure here is not one.
            ref.get(Source.SERVER).continueWith { changed }
        }
    }

    private fun record(brush: WatchBrush): Task<Boolean> {
        val db = FirebaseFirestore.getInstance()
        val user = userOf(brush.uid)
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
            for (key in BRUSH_FACTS) {
                patch[key] = FieldValue.delete()
            }
            if (task["countedOn"] == null) {
                patch["countedOn"] = brush.day
                tx.set(user.collection("brushDays").document(brush.day),
                    mapOf("date" to brush.day, "count" to FieldValue.increment(1L)), SetOptions.merge())
            }
            tx.update(ref, patch)
            true
        }
    }

    private companion object {
        val COMPLETED = listOf("completedAt", "completedHour")
        val BRUSH_FACTS = listOf("completedPlaceId", "completedPlaceName", "completedPoiType",
            "completedFood", "strokeFromHomeM", "strokeApartM", "completedTripId")
    }
}
