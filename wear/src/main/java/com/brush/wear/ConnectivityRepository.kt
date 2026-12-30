/**
 * ConnectivityRepository.kt — whether the paired phone is in reach (KAN-106).
 *
 * MainActivity asks while the app is on screen. The listener service is not told:
 * Wear OS no longer wakes it when the phone comes and goes.
 */

package com.brush.wear

import android.content.Context
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

object ConnectivityRepository {

    private val _phoneConnected = MutableStateFlow(true) // optimistic default
    val phoneConnected: StateFlow<Boolean> = _phoneConnected

    fun refresh(context: Context) {
        val app = context.applicationContext
        Wearable.getNodeClient(app).connectedNodes.addOnSuccessListener { nodes ->
            val back = nodes.isNotEmpty() && !_phoneConnected.value
            _phoneConnected.value = nodes.isNotEmpty()
            if (back) MarkDoneClient.flushPendingQueue(app)
        }
    }
}
