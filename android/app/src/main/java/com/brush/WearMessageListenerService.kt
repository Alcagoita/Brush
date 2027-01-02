package com.brush

import com.brush.sync.WatchBrush
import com.brush.sync.WatchDelete
import com.brush.sync.WatchNewTask
import com.brush.sync.WatchPaint
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.WearableListenerService
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldPath
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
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
            // Let go with its task's brush, when the account is no longer the same.
            WatchPaint.PATH -> WatchPaint.decode(json)?.takeIf { it.belongsTo(uid) }
                ?.let { answer(it.uid, paint(it)) { WearSyncModule.paintedTasks.add("${it.uid}/${it.task}") } }
            WatchDelete.PATH -> WatchDelete.decode(json)
                // What the app has to know is kept by delete() itself.
                ?.let { if (it.belongsTo(uid)) answer(it.uid, delete(it)) {} else notNow() }
            else -> null
        // Nothing this phone could ever save: the watch can let it go.
        } ?: Tasks.forResult(WatchBrush.ACK.toByteArray())
    }

    /** Its account isn't signed in here. Anything but an ACK keeps it on the watch, which tries again. */
    private fun notNow(): Task<ByteArray> = Tasks.forResult(ByteArray(0))

    /** Tells the watch it is saved, and the app that the list changed. A failure here keeps it on the watch. */
    private fun answer(
        uid: String, saved: Task<Boolean>, note: () -> Unit = { WearSyncModule.changedUsers.add(uid) },
    ): Task<ByteArray> = saved.onSuccessTask { changed ->
        if (changed) {
            note()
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
     * One line, as when it is painted on the phone: saved here at once, with or without
     * internet. The read has what this phone changed itself, sent or not.
     */
    private fun paint(paint: WatchPaint): Task<Boolean> {
        val ref = userOf(paint.uid).collection("tasks").document(paint.task)
        return ref.get().onSuccessTask { found ->
            if (!paint.shouldRecord(found.data)) return@onSuccessTask Tasks.forResult(false)
            // Its answer comes from the server, so nobody waits for it.
            ref.update(FieldPath.of("list", paint.line, "painted"), paint.painted,
                FieldPath.of("list", paint.line, "paintedAt"), paint.at)
            // Read after the write, so it is on the phone before the watch is told.
            ref.get(Source.CACHE).onSuccessTask { Tasks.forResult(true) }
        }
    }

    /**
     * As when it is deleted on the phone: with or without internet, and nobody waits for
     * the server. Not a transaction: that would not see a brush this phone has yet to send.
     * What stays open: another device brushing the task after this read, or before this
     * phone is online again. The delete then wins, as it does from the phone.
     */
    private fun delete(delete: WatchDelete): Task<Boolean> {
        val ref = userOf(delete.uid).collection("tasks").document(delete.id)
        return ref.get().onSuccessTask { found ->
            if (!delete.shouldDelete(found.data)) return@onSuccessTask Tasks.forResult(false)
            // Saved first, so its reminder is cancelled even if the app closes now.
            check(WearSyncModule.deletedTasks(this).edit()
                .putString("${delete.uid}/${delete.id}", found.getString("scheduledDate").orEmpty()).commit())
            ref.delete()
            // Answered after the delete is on the phone. A task that is gone can also be a failed read.
            ref.get(Source.CACHE).continueWith { true }
        }
    }

    // Let pending phone writes reach Firestore before checking which brush to undo.
    private fun takeBack(brush: WatchBrush): Task<Boolean> {
        val db = FirebaseFirestore.getInstance()
        val user = userOf(brush.uid)
        val ref = user.collection("tasks").document(brush.id)
        // Offline this runs out, and the watch tries again.
        return Tasks.withTimeout(db.waitForPendingWrites(), 20, TimeUnit.SECONDS).onSuccessTask { db.runTransaction { tx ->
            val task = tx.get(ref).data ?: return@runTransaction false
            val patch = mutableMapOf<String, Any?>("lastWatchBrushAt" to brush.receiptAfterUndo(task))
            if (brush.shouldUndo(task, (task["completedAt"] as? Timestamp)?.toDate()?.time)) {
                patch["done"] = false
                patch["completedDay"] = null
                patch["completedDayAtMs"] = FieldValue.delete()
                for (key in COMPLETED + BRUSH_FACTS) patch[key] = FieldValue.delete()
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
                "completedDay" to brush.day,
                "completedDayAtMs" to brush.at,
                "lastWatchBrushAt" to brush.at,
            )
            // A watch brush carries no location or trip facts.
            for (key in BRUSH_FACTS) {
                patch[key] = FieldValue.delete()
            }
            tx.update(ref, patch)
            true
        }.onSuccessTask { changed ->
            if (!changed) return@onSuccessTask Tasks.forResult(false)
            // On the phone before the app is told (KAN-722). Saved already, so a failure here is not one.
            ref.get(Source.SERVER).continueWith { true }
        }
    }

    private companion object {
        val COMPLETED = listOf("completedAt", "completedHour")
        val BRUSH_FACTS = listOf("completedPlaceId", "completedPlaceName", "completedPoiType",
            "completedFood", "strokeFromHomeM", "strokeApartM", "completedTripId")
    }
}
