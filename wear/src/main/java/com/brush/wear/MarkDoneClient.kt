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
import com.brush.sync.WatchDelete
import com.brush.sync.WatchNewTask
import com.brush.sync.WatchPaint
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.Wearable
import java.util.concurrent.TimeUnit

/** A quick task left on the ring is sent after this long, even if the app was closed meanwhile. */
private const val CHOOSING_MS = 120_000L

object MarkDoneClient {
    /** How long a brushed task stays on the face, and the phone waits to hear of it. After that, the list brings it back. */
    fun undoMs(context: Context): Long = timeToAct(context, 5_000)

    // Longer when the user asked the watch for more time to act.
    private fun timeToAct(context: Context, ms: Int): Long = context.getSystemService(AccessibilityManager::class.java)
        .getRecommendedTimeoutMillis(ms, AccessibilityManager.FLAG_CONTENT_CONTROLS).toLong()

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
        TaskRepository.queue?.waitingTasks()?.forEach { schedule(context, it, ExistingWorkPolicy.KEEP) }
        TaskRepository.queue?.waitingPaints()?.forEach { schedule(context, it, ExistingWorkPolicy.KEEP) }
        TaskRepository.queue?.waitingDeletes()?.forEach { schedule(context, it, ExistingWorkPolicy.KEEP) }
    }

    fun send(context: Context, task: WatchTask): WatchBrush? {
        val brush = TaskRepository.brush(task) ?: return null
        prefs(context).edit().putBoolean("hasBrushed", true).apply()
        schedule(context, brush, ExistingWorkPolicy.KEEP)
        return brush
    }

    fun takeBack(context: Context, brush: WatchBrush): Boolean {
        if (!TaskRepository.unbrush(brush, undoMs(context))) return false
        // Nothing left to say, or the phone still has to hear about the undo.
        if (TaskRepository.queue?.phoneFor(brush) == null) WorkManager.getInstance(context).cancelUniqueWork(workName(brush))
        else schedule(context, brush, ExistingWorkPolicy.REPLACE)
        return true
    }

    /** One line of a list, painted or taken back. False when it could not be saved. */
    fun paint(context: Context, task: String, line: String, painted: Boolean): Boolean {
        val paint = TaskRepository.paint(task, line, painted) ?: return false
        schedule(context, paint, ExistingWorkPolicy.REPLACE)
        return true
    }

    /** Off the list at once, and off the phone when it can be reached. False when it could not be saved. */
    fun delete(context: Context, task: String): Boolean {
        if (!TaskRepository.delete(task)) return false
        TaskRepository.queue?.waitingDeletes()?.forEach { schedule(context, it, ExistingWorkPolicy.KEEP) }
        return true
    }

    /** Saved at once, sent when the user is done choosing ([sendTasks]): until then it can be taken off. */
    fun addTask(context: Context, kind: String, title: String): WatchNewTask? =
        TaskRepository.addTask(kind, title)?.also { schedule(context, it, ExistingWorkPolicy.KEEP) }

    fun takeOff(context: Context, task: WatchNewTask): Boolean {
        if (!TaskRepository.takeOff(task)) return false
        WorkManager.getInstance(context).cancelUniqueWork(workName(task))
        return true
    }

    fun sendTasks(context: Context) {
        TaskRepository.queue?.waitingTasks()?.forEach { schedule(context, it, ExistingWorkPolicy.REPLACE, wait = 0) }
    }

    fun flushPendingQueue(context: Context) {
        TaskRepository.queue?.waiting()?.forEach { schedule(context, it, ExistingWorkPolicy.REPLACE) }
        TaskRepository.queue?.waitingTasks()?.forEach { schedule(context, it, ExistingWorkPolicy.REPLACE) }
        TaskRepository.queue?.waitingPaints()?.forEach { schedule(context, it, ExistingWorkPolicy.REPLACE) }
        TaskRepository.queue?.waitingDeletes()?.forEach { schedule(context, it, ExistingWorkPolicy.REPLACE) }
    }

    private fun workName(brush: WatchBrush) = "brush/${brush.uid}/${brush.id}/${brush.at}"
    private fun workName(task: WatchNewTask) = "new/${task.uid}/${task.id}"
    // One for each line, so the latest change takes the place of the one before.
    private fun workName(paint: WatchPaint) = "paint/${paint.uid}/${paint.task}/${paint.line}"
    private fun workName(delete: WatchDelete) = "delete/${delete.uid}/${delete.id}"

    // The phone hears about a brush only once it can't be taken back here, and about an undo right away.
    private fun schedule(context: Context, brush: WatchBrush, policy: ExistingWorkPolicy) {
        val wait = if (TaskRepository.queue?.isUndo(brush) == true) 0
            else brush.at + undoMs(context) - System.currentTimeMillis()
        enqueue(context, workName(brush), policy, wait,
            OneTimeWorkRequest.Builder(BrushWorker::class.java)
                .setInputData(Data.Builder().putString("brush", brush.encode()).build()))
    }

    private fun schedule(
        context: Context, task: WatchNewTask, policy: ExistingWorkPolicy,
        wait: Long = task.at + CHOOSING_MS - System.currentTimeMillis(),
    ) = enqueue(context, workName(task), policy, wait,
        OneTimeWorkRequest.Builder(NewTaskWorker::class.java)
            .setInputData(Data.Builder().putString("task", task.encode()).build()))

    private fun schedule(context: Context, paint: WatchPaint, policy: ExistingWorkPolicy) =
        enqueue(context, workName(paint), policy, 0,
            OneTimeWorkRequest.Builder(PaintWorker::class.java)
                .setInputData(Data.Builder().putString("paint", paint.encode()).build()))

    private fun schedule(context: Context, delete: WatchDelete, policy: ExistingWorkPolicy) =
        enqueue(context, workName(delete), policy, 0,
            OneTimeWorkRequest.Builder(DeleteWorker::class.java)
                .setInputData(Data.Builder().putString("delete", delete.encode()).build()))

    private fun enqueue(
        context: Context, name: String, policy: ExistingWorkPolicy, wait: Long, work: OneTimeWorkRequest.Builder,
    ) {
        WorkManager.getInstance(context).enqueueUniqueWork(name, policy, work
            .setInitialDelay(wait.coerceAtLeast(0), TimeUnit.MILLISECONDS)
            .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
            .build())
    }

    /** True once the phone has saved it. A timeout can also mean just the reply was lost. */
    internal fun tell(context: Context, phone: String, path: String, json: String): Boolean = try {
        val request = Wearable.getMessageClient(context).sendRequest(phone, path, json.toByteArray())
        Tasks.await(request, 60, TimeUnit.SECONDS).decodeToString() == WatchBrush.ACK
    } catch (_: Exception) {
        false
    }
}

class BrushWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val brush = WatchBrush.decode(inputData.getString("brush") ?: "") ?: return Result.failure()
        MarkDoneClient.initialise(applicationContext)
        val queue = TaskRepository.queue ?: return Result.success()
        val phone = queue.phoneFor(brush) ?: return Result.success()
        // The phone can't brush a task it hasn't been given yet.
        if (queue.isWaitingTask(brush.uid, brush.id)) return Result.retry()
        val undo = queue.isUndo(brush)
        val told = MarkDoneClient.tell(applicationContext, phone,
            if (undo) WatchBrush.UNDO_PATH else WatchBrush.PATH, brush.encode())
        return if (told && TaskRepository.acknowledge(brush, undo)) Result.success() else Result.retry()
    }
}

class NewTaskWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val task = WatchNewTask.decode(inputData.getString("task") ?: "") ?: return Result.failure()
        MarkDoneClient.initialise(applicationContext)
        val queue = TaskRepository.queue ?: return Result.success()
        val phone = queue.startSending(task)
            ?: return if (queue.isWaitingTask(task.uid, task.id)) Result.retry() else Result.success()
        val told = MarkDoneClient.tell(applicationContext, phone, WatchNewTask.PATH, task.encode())
        return if (told && TaskRepository.acknowledge(task)) Result.success() else Result.retry()
    }
}

class PaintWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val asked = WatchPaint.decode(inputData.getString("paint") ?: "") ?: return Result.failure()
        MarkDoneClient.initialise(applicationContext)
        // The app may have closed after saving a later change and before scheduling it.
        val paint = TaskRepository.queue?.newest(asked) ?: return Result.success()
        val phone = TaskRepository.queue?.phoneFor(paint) ?: return Result.success()
        val told = MarkDoneClient.tell(applicationContext, phone, WatchPaint.PATH, paint.encode())
        return if (told && TaskRepository.acknowledge(paint)) Result.success() else Result.retry()
    }
}

class DeleteWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val delete = WatchDelete.decode(inputData.getString("delete") ?: "") ?: return Result.failure()
        MarkDoneClient.initialise(applicationContext)
        val queue = TaskRepository.queue ?: return Result.success()
        val phone = queue.phoneFor(delete) ?: return Result.success()
        if (queue.isTooEarly(delete)) return Result.retry()
        val told = MarkDoneClient.tell(applicationContext, phone, WatchDelete.PATH, delete.encode())
        return if (told && TaskRepository.acknowledge(delete)) Result.success() else Result.retry()
    }
}
