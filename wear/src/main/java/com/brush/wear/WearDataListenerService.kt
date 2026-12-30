package com.brush.wear

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService

class WearDataListenerService : WearableListenerService() {

    companion object {
        const val PATH_TASKS = "/brush/tasks"
    }

    override fun onCreate() {
        super.onCreate()
        MarkDoneClient.initialise(this)
    }

    // ── DataClient: task list sync (KAN-35) ───────────────────────────────────────
    override fun onDataChanged(events: DataEventBuffer) {
        events.forEach { event ->
            if (event.dataItem.uri.path != PATH_TASKS) return@forEach
            when (event.type) {
                DataEvent.TYPE_DELETED -> TaskRepository.update(null)
                DataEvent.TYPE_CHANGED -> {
                    TaskRepository.update(PhoneList.from(DataMapItem.fromDataItem(event.dataItem)))
                }
            }
        }
    }
}
