package com.brush.wear

import android.content.Context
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
    @Synchronized
    fun initialise(context: Context) {
        if (TaskRepository.queue != null) return
        val prefs = context.getSharedPreferences("watchBrushes", Context.MODE_PRIVATE)
        TaskRepository.queue = BrushQueue(prefs.getString("queue", null)) {
            prefs.edit().putString("queue", it).commit()
        }
        TaskRepository.queue?.waiting()?.forEach { schedule(context, it, ExistingWorkPolicy.KEEP) }
    }

    fun send(context: Context, task: WatchTask) {
        val brush = TaskRepository.brush(task) ?: return
        schedule(context, brush, ExistingWorkPolicy.KEEP)
    }

    fun flushPendingQueue(context: Context) {
        TaskRepository.queue?.waiting()?.forEach { schedule(context, it, ExistingWorkPolicy.REPLACE) }
    }

    private fun schedule(context: Context, brush: WatchBrush, policy: ExistingWorkPolicy) {
        val work = OneTimeWorkRequest.Builder(BrushWorker::class.java)
            .setInputData(Data.Builder().putString("brush", brush.encode()).build())
            .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork("brush/${brush.uid}/${brush.id}/${brush.at}", policy, work)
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
