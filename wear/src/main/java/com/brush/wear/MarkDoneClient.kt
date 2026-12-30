package com.brush.wear

import android.content.Context
import android.view.accessibility.AccessibilityManager
import androidx.work.BackoffPolicy
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.brush.sync.WatchBrush
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.Wearable
import java.util.concurrent.TimeUnit

object MarkDoneClient {
    /** How long a brush can be taken back. Longer when the user asked the watch for more time to act. */
    fun undoMs(context: Context): Long = context.getSystemService(AccessibilityManager::class.java)
        .getRecommendedTimeoutMillis(10_000, AccessibilityManager.FLAG_CONTENT_CONTROLS).toLong()

    private fun prefs(context: Context) = context.getSharedPreferences("watchBrushes", Context.MODE_PRIVATE)

    /** Whether anyone has brushed on this watch: until then, the screen says how. */
    fun hasBrushed(context: Context) = prefs(context).getBoolean("hasBrushed", false)

    @Synchronized
    fun initialise(context: Context) {
        if (TaskRepository.queue != null) return
        val prefs = prefs(context)
        TaskRepository.queue = BrushQueue(prefs.getString("queue", null)) {
            prefs.edit().putString("queue", it).commit()
        }
        TaskRepository.queue?.waiting()?.forEach { schedule(context, it, ExistingWorkPolicy.KEEP) }
    }

    fun send(context: Context, task: WatchTask): WatchBrush? {
        val brush = TaskRepository.brush(task) ?: return null
        prefs(context).edit().putBoolean("hasBrushed", true).apply()
        schedule(context, brush, ExistingWorkPolicy.KEEP)
        return brush
    }

    fun takeBack(context: Context, brush: WatchBrush): Boolean {
        if (!TaskRepository.unbrush(brush, undoMs(context))) return false
        WorkManager.getInstance(context).cancelUniqueWork(workName(brush))
        return true
    }

    fun flushPendingQueue(context: Context) {
        TaskRepository.queue?.waiting()?.forEach { schedule(context, it, ExistingWorkPolicy.REPLACE) }
    }

    private fun workName(brush: WatchBrush) = "brush/${brush.uid}/${brush.id}/${brush.at}"

    // The phone hears about a brush only once it can't be taken back here.
    private fun schedule(context: Context, brush: WatchBrush, policy: ExistingWorkPolicy) {
        val work = OneTimeWorkRequest.Builder(BrushWorker::class.java)
            .setInputData(Data.Builder().putString("brush", brush.encode()).build())
            .setInitialDelay((brush.at + undoMs(context) - System.currentTimeMillis()).coerceAtLeast(0),
                TimeUnit.MILLISECONDS)
            .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(workName(brush), policy, work)
    }
}

class BrushWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val brush = WatchBrush.decode(inputData.getString("brush") ?: "") ?: return Result.failure()
        MarkDoneClient.initialise(applicationContext)
        val phone = TaskRepository.queue?.phoneFor(brush) ?: return Result.success()
        return try {
            val request = Wearable.getMessageClient(applicationContext)
                .sendRequest(phone, WatchBrush.PATH, brush.encode().toByteArray())
            val reply = Tasks.await(request, 60, TimeUnit.SECONDS).decodeToString()
            if (reply == WatchBrush.ACK && TaskRepository.acknowledge(brush)) Result.success()
            else Result.retry()
        } catch (_: Exception) {
            // A timeout can also mean just the reply was lost.
            Result.retry()
        }
    }
}
