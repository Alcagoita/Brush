/**
 * MainActivity.kt — Wear OS launcher activity (KAN-37).
 *
 * Entry point for the Brush watch companion. Renders the TaskListScreen,
 * which observes TaskRepository.tasks and displays the synced task list.
 *
 * Task data flows: phone → WearSyncModule → DataClient → WearDataListenerService
 * → TaskRepository (StateFlow) → TaskListScreen (recompose on update).
 *
 * Mark-done interaction (tap on task row) is implemented in KAN-38.
 */

package com.brush.wear

import android.net.Uri
import android.os.Bundle
import android.util.Log
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Wearable
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.brush.wear.ui.TaskListScreen

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        MarkDoneClient.initialise(this)
        // DataClient holds the last phone list locally, even while disconnected.
        TaskRepository.restoreStoredTasks { restore ->
            val uri = Uri.parse("wear://*${WearDataListenerService.PATH_TASKS}")
            Wearable.getDataClient(this).getDataItems(uri, DataClient.FILTER_LITERAL)
                .addOnSuccessListener { items ->
                    try {
                        val latest = items.map { DataMapItem.fromDataItem(it) }
                            .maxByOrNull { it.dataMap.getLong("updatedAt") }
                        restore(latest?.let { PhoneList.from(it) })
                    } finally {
                        items.release()
                    }
                }
                .addOnFailureListener { Log.w("BrushWear", "Could not read stored tasks", it) }
        }
        setContent {
            TaskListScreen()
        }
    }
}
