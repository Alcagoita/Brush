/**
 * MainActivity.kt — Wear OS launcher activity (KAN-37).
 *
 * Task data flows: phone → WearSyncModule → DataClient → WearDataListenerService
 * → TaskRepository (StateFlow) → WatchScreen.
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.brush.wear.ui.WatchScreen
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val PHONE_CHECK_MS = 10_000L

class MainActivity : ComponentActivity() {

    // Each time the wrist comes up, the screen starts again from what is close by.
    private var openedAt by mutableLongStateOf(0L)

    override fun onResume() {
        super.onResume()
        openedAt = System.currentTimeMillis()
    }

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
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                while (true) {
                    ConnectivityRepository.refresh(this@MainActivity)
                    delay(PHONE_CHECK_MS)
                }
            }
        }
        setContent { WatchScreen(openedAt, onLeave = ::finish) }
    }
}
