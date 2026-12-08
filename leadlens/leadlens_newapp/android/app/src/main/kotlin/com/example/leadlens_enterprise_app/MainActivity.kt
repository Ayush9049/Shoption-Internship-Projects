package com.example.leadlens_enterprise_app



import android.Manifest

import android.app.NotificationChannel

import android.app.NotificationManager

import android.app.PendingIntent

import android.content.BroadcastReceiver

import android.content.Context

import android.content.Intent

import android.content.IntentFilter

import android.content.pm.PackageManager

import android.net.Uri

import android.os.Build

import android.os.Bundle

import android.os.Handler

import android.os.Looper

import android.provider.Settings

import android.telecom.TelecomManager

import android.telephony.PhoneStateListener

import android.telephony.SubscriptionInfo

import android.telephony.SubscriptionManager

import android.telephony.TelephonyCallback

import android.telephony.TelephonyManager

import android.util.Log

import android.view.WindowManager

import androidx.core.app.ActivityCompat

import androidx.core.app.NotificationCompat

import io.flutter.embedding.android.FlutterActivity

import io.flutter.embedding.engine.FlutterEngine

import io.flutter.plugin.common.EventChannel

import io.flutter.plugin.common.MethodChannel



class MainActivity : FlutterActivity() {



    companion object {

        private const val TAG = "LeadLensMainActivity"

        var pendingPreviewPayload: Map<String, Any?>? = null

        var pendingOutcomePayload: Map<String, Any?>? = null

        var currentInstance: MainActivity? = null

    }



    private val METHOD_CHANNEL = "com.example.leadlens_enterprise_app/dialer"

    private val EVENT_CHANNEL = "com.example.leadlens_enterprise_app/call_state"

    private val OUTCOME_NOTIFICATION_CHANNEL_ID = "leadlens_call_outcome_channel"

    private val OUTCOME_NOTIFICATION_ID = 9022



    private var eventSink: EventChannel.EventSink? = null

    private var telephonyManager: TelephonyManager? = null

    private var methodChannel: MethodChannel? = null



    // Call tracking state

    private var isExpectingCallStart = false

    private var isCallInProgress = false

    private var isIncomingRinging = false

    private var lastIncomingNumber: String? = null

    private var callStartedEpochMs: Long = 0L

    private var lastPlacedNumber: String? = null

    private val handler = Handler(Looper.getMainLooper())

    private var callTimeoutRunnable: Runnable? = null



    // Listeners for telephony state

    private var telephonyCallback: Any? = null

    private var legacyPhoneStateListener: PhoneStateListener? = null



    private val leadlensActionReceiver = object : BroadcastReceiver() {

        override fun onReceive(context: Context?, intent: Intent?) {

            val action = intent?.action ?: return

            Log.e(TAG, "leadlensActionReceiver onReceive: action=$action")

            when (action) {

                "com.example.leadlens.ACTION_LEAD_PREVIEW" -> {

                    handleLeadPreviewIntent(intent)

                }

                "com.example.leadlens.ACTION_CALL_OUTCOME" -> {

                    handleCallOutcomeIntent(intent)

                }

                "com.example.leadlens.ACTION_DISMISS_PREVIEW" -> {

                    Log.e(TAG, "Dismiss preview broadcast received from Extension App")

                    pendingPreviewPayload = null

                    runOnUiThread {

                        methodChannel?.invokeMethod("onDismissLeadPreview", null)

                    }

                }

            }

        }

    }



        private var isActivityResumed: Boolean = false



    override fun onResume() {

        super.onResume()

        isActivityResumed = true

        Log.i(TAG, "MainActivity onResume: LeadLens is in foreground")

        try {

            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            manager.cancel(OUTCOME_NOTIFICATION_ID)

        } catch (_: Exception) {}



        val outcome = pendingOutcomePayload

        if (outcome != null) {

            Log.i(TAG, "Dispatching pendingOutcomePayload to Flutter on onResume: $outcome")

            pendingOutcomePayload = null

            handler.postDelayed({

                methodChannel?.invokeMethod("onIncomingCallOutcome", outcome)

            }, 300)

        }



        try {

            val fgIntent = Intent("com.example.callrecordtester.ACTION_LEADLENS_FOREGROUND").apply {

                putExtra("is_foreground", true)

                setPackage("com.example.callrecordtester")

            }

            sendBroadcast(fgIntent)



            val cancelIntent = Intent("com.example.callrecordtester.ACTION_CANCEL_PREVIEW_NOTIFICATION").apply {

                setPackage("com.example.callrecordtester")

            }

            sendBroadcast(cancelIntent)

        } catch (_: Exception) {}

    }



    override fun onPause() {

        super.onPause()

        isActivityResumed = false

        Log.i(TAG, "MainActivity onPause: LeadLens left foreground")

        try {

            val bgIntent = Intent("com.example.callrecordtester.ACTION_LEADLENS_FOREGROUND").apply {

                putExtra("is_foreground", false)

                setPackage("com.example.callrecordtester")

            }

            sendBroadcast(bgIntent)

        } catch (_: Exception) {}

    }



    override fun onCreate(savedInstanceState: Bundle?) {

        super.onCreate(savedInstanceState)

        currentInstance = this

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {

            setShowWhenLocked(true)

            setTurnScreenOn(true)

        } else {

            @Suppress("DEPRECATION")

            window.addFlags(

                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or

                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or

                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON

            )

        }

        registerLeadlensReceiver()

        handleLeadPreviewIntent(intent)

        handleCallOutcomeIntent(intent)

    }



    override fun onNewIntent(intent: Intent) {

        super.onNewIntent(intent)

        setIntent(intent)

        Log.e(TAG, "onNewIntent called with action=${intent.action}")

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {

            setShowWhenLocked(true)

            setTurnScreenOn(true)

        } else {

            @Suppress("DEPRECATION")

            window.addFlags(

                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or

                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or

                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON

            )

        }

        handleLeadPreviewIntent(intent)

        handleCallOutcomeIntent(intent)

    }



    private fun registerLeadlensReceiver() {

        val filter = IntentFilter().apply {

            addAction("com.example.leadlens.ACTION_LEAD_PREVIEW")

            addAction("com.example.leadlens.ACTION_CALL_OUTCOME")

            addAction("com.example.leadlens.ACTION_DISMISS_PREVIEW")

        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {

            registerReceiver(leadlensActionReceiver, filter, Context.RECEIVER_EXPORTED)

        } else {

            registerReceiver(leadlensActionReceiver, filter)

        }

    }



    private fun handleCallOutcomeIntent(intent: Intent?) {

        if (intent == null) return

        val action = intent.action

        Log.e(TAG, "handleCallOutcomeIntent: action=$action, isActivityResumed=$isActivityResumed")

        if (action == "com.example.leadlens.ACTION_CALL_OUTCOME") {

            val leadId = intent.getIntExtra("lead_id", 0)

            val leadName = intent.getStringExtra("lead_name") ?: "Upcoming Lead"

            val leadPhone = intent.getStringExtra("lead_phone") ?: ""

            val leadCity = intent.getStringExtra("lead_city") ?: ""

            val durationSec = intent.getIntExtra("duration_seconds", 0)

            val campId = intent.getStringExtra("campaign_id") ?: ""



            val payload = mapOf(

                "lead_id" to leadId,

                "lead_name" to leadName,

                "lead_phone" to leadPhone,

                "lead_city" to leadCity,

                "duration_seconds" to durationSec,

                "campaign_id" to campId

            )

            pendingOutcomePayload = payload



            if (isActivityResumed) {

                runOnUiThread {

                    methodChannel?.invokeMethod("onIncomingCallOutcome", payload)

                }

            } else {

                postOutcomeNotification(

                    title = "Call with $leadName ended (${durationSec}s)",

                    message = "Tap to assign stage, add tags, and remarks"

                )

            }

        }

    }



    private fun handleLeadPreviewIntent(intent: Intent?) {

        if (intent == null) return

        val phone = intent.getStringExtra("lead_phone")

        val action = intent.action

        Log.e(TAG, "handleLeadPreviewIntent: action=$action, phone=$phone, channelReady=${methodChannel != null}")

        if (isActivityResumed) {

            try {

                val cancelIntent = Intent("com.example.callrecordtester.ACTION_CANCEL_PREVIEW_NOTIFICATION").apply {

                    setPackage("com.example.callrecordtester")

                }

                sendBroadcast(cancelIntent)

            } catch (_: Exception) {}

        }



        if (!phone.isNullOrEmpty() || action == "com.example.leadlens.ACTION_LEAD_PREVIEW") {

            val payload = mapOf(

                "lead_name" to (intent.getStringExtra("lead_name") ?: "Upcoming Lead"),

                "lead_phone" to (phone ?: ""),

                "lead_city" to (intent.getStringExtra("lead_city") ?: ""),

                "lead_notes" to (intent.getStringExtra("lead_notes") ?: ""),

                "lead_attempt" to intent.getIntExtra("lead_attempt", 0),

                "countdown_seconds" to intent.getIntExtra("countdown_seconds", 30),

                "campaign_id" to (intent.getStringExtra("campaign_id") ?: ""),

                "session_id" to (intent.getStringExtra("session_id") ?: "")

            )

            pendingPreviewPayload = payload

            runOnUiThread {

                methodChannel?.invokeMethod("onIncomingLeadPreview", payload)

            }

        }

    }



    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {

        super.configureFlutterEngine(flutterEngine)



        telephonyManager = getSystemService(Context.TELEPHONY_SERVICE) as TelephonyManager

        registerCallStateListener()

        createOutcomeNotificationChannel()



        // ─── Method Channel ──────────────────────────────────────────────────

        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, METHOD_CHANNEL)

        methodChannel = channel

        channel.setMethodCallHandler { call, result ->

            when (call.method) {

                "getPendingLeadPreview" -> {

                    val pending = pendingPreviewPayload

                    Log.e(TAG, "getPendingLeadPreview called by Flutter, returning: $pending")

                    pendingPreviewPayload = null

                    result.success(pending)

                }



                "getPendingCallOutcome" -> {

                    val pending = pendingOutcomePayload

                    Log.e(TAG, "getPendingCallOutcome called by Flutter, returning: $pending")

                    pendingOutcomePayload = null

                    result.success(pending)

                }



                "triggerExtensionManualCall" -> {

                    try {

                        Log.e(TAG, "Broadcasting ACTION_TRIGGER_MANUAL_CALL to extension app")

                        val broadcastIntent = Intent("com.example.callrecordtester.ACTION_TRIGGER_MANUAL_CALL").apply {

                            setPackage("com.example.callrecordtester")

                        }

                        sendBroadcast(broadcastIntent)

                        result.success(true)

                    } catch (e: Exception) {

                        result.error("BROADCAST_ERROR", e.message, null)

                    }

                }



                "pauseExtensionSession" -> {

                    try {

                        Log.e(TAG, "Broadcasting ACTION_PAUSE_SESSION to extension app")

                        val broadcastIntent = Intent("com.example.callrecordtester.ACTION_PAUSE_SESSION").apply {

                            setPackage("com.example.callrecordtester")

                        }

                        sendBroadcast(broadcastIntent)

                        result.success(true)

                    } catch (e: Exception) {

                        result.error("BROADCAST_ERROR", e.message, null)

                    }

                }



                "placeCall" -> {

                    val number = call.argument<String>("number")

                    val simId = call.argument<Int>("simSubscriptionId")

                    if (number.isNullOrEmpty()) {

                        result.error("INVALID_NUMBER", "Phone number is required", null)

                        return@setMethodCallHandler

                    }

                    val success = performCall(number, simId)

                    if (success) {

                        result.success(true)

                    } else {

                        result.error("CALL_FAILED", "Failed to launch call intent or missing permission", null)

                    }

                }



                "openDialer" -> {

                    val number = call.argument<String>("number")

                    if (number.isNullOrEmpty()) {

                        result.error("INVALID_NUMBER", "Phone number is required", null)

                        return@setMethodCallHandler

                    }

                    val success = openSystemDialer(number)

                    result.success(success)

                }



                "getSimCards" -> {

                    val sims = getAvailableSimCards()

                    result.success(sims)

                }



                "startForegroundService" -> {

                    val title = call.argument<String>("title") ?: "LeadLens Autodialer"

                    val content = call.argument<String>("content") ?: "Dialing session is active"

                    val intent = Intent(this, DialerForegroundService::class.java).apply {

                        action = DialerForegroundService.ACTION_START

                        putExtra(DialerForegroundService.EXTRA_TITLE, title)

                        putExtra(DialerForegroundService.EXTRA_CONTENT, content)

                    }

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {

                        startForegroundService(intent)

                    } else {

                        startService(intent)

                    }

                    result.success(true)

                }



                "stopForegroundService" -> {

                    val intent = Intent(this, DialerForegroundService::class.java).apply {

                        action = DialerForegroundService.ACTION_STOP

                    }

                    startService(intent)

                    result.success(true)

                }



                "bringToFront" -> {

                    val title = call.argument<String>("title") ?: "Next Call in 30s"

                    val message = call.argument<String>("message") ?: "Tap to review lead details before call starts."

                    val brought = bringAppToFront(title, message)

                    result.success(brought)

                }



                "openBatterySettings" -> {

                    openBatteryOptimizationSettings()

                    result.success(true)

                }



                "openExactAlarmSettings" -> {

                    openExactAlarmSettingsScreen()

                    result.success(true)

                }



                "deviceBrand" -> {

                    result.success(Build.MANUFACTURER.lowercase())

                }



                else -> result.notImplemented()

            }

        }



        // ─── Event Channel for Call State ─────────────────────────────────────

        EventChannel(flutterEngine.dartExecutor.binaryMessenger, EVENT_CHANNEL).setStreamHandler(

            object : EventChannel.StreamHandler {

                override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {

                    eventSink = events

                }



                override fun onCancel(arguments: Any?) {

                    eventSink = null

                }

            }

        )

    }



    private fun openSystemDialer(number: String): Boolean {

        return try {

            val uri = Uri.parse("tel:${Uri.encode(number)}")

            val dialIntent = Intent(Intent.ACTION_DIAL, uri).apply {

                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

            }

            startActivity(dialIntent)

            true

        } catch (e: Exception) {

            false

        }

    }



    private fun performCall(number: String, simSubscriptionId: Int?): Boolean {

        if (ActivityCompat.checkSelfPermission(this, Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {

            // Permission not granted: open system dialer directly without requiring dangerous permissions

            return openSystemDialer(number)

        }



        lastPlacedNumber = number

        isExpectingCallStart = true

        isCallInProgress = false

        callStartedEpochMs = 0L



        // Start 15-second timeout: if OFFHOOK does not begin, emit call_did_not_start

        callTimeoutRunnable?.let { handler.removeCallbacks(it) }

        callTimeoutRunnable = Runnable {

            if (isExpectingCallStart && !isCallInProgress) {

                isExpectingCallStart = false

                lastPlacedNumber = null

                val payload = mapOf(

                    "event" to "call_did_not_start",

                    "reason" to "OFFHOOK did not start within 15 seconds"

                )

                eventSink?.success(payload)

            }

        }

        handler.postDelayed(callTimeoutRunnable!!, 15000L)



        val uri = Uri.parse("tel:${Uri.encode(number)}")

        val callIntent = Intent(Intent.ACTION_CALL, uri).apply {

            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)



            // Optional multi-SIM routing

            if (simSubscriptionId != null && simSubscriptionId >= 0) {

                putExtra("simSlot", simSubscriptionId)

                putExtra("com.android.phone.extra.slot", simSubscriptionId)

                putExtra("subscription", simSubscriptionId)

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {

                    putExtra(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, simSubscriptionId)

                }

            }

        }



        return try {

            startActivity(callIntent)

            true

        } catch (e: Exception) {

            isExpectingCallStart = false

            callTimeoutRunnable?.let { handler.removeCallbacks(it) }

            false

        }

    }



    private fun handleCallStateChanged(state: Int) {

        when (state) {

            TelephonyManager.CALL_STATE_OFFHOOK -> {

                isIncomingRinging = false

                // Call has connected / agent is in call

                if (isExpectingCallStart || isCallInProgress) {

                    callTimeoutRunnable?.let { handler.removeCallbacks(it) }

                    isExpectingCallStart = false

                    if (!isCallInProgress) {

                        isCallInProgress = true

                        callStartedEpochMs = System.currentTimeMillis()

                        val payload = mapOf(

                            "event" to "call_started",

                            "timestamp" to callStartedEpochMs

                        )

                        runOnUiThread { eventSink?.success(payload) }

                    }

                }

            }



            TelephonyManager.CALL_STATE_IDLE -> {

                if (isIncomingRinging) {
                    isIncomingRinging = false
                    val missedPayload = mapOf(
                        "event" to "incoming_call_missed",
                        "timestamp" to System.currentTimeMillis(),
                        "phone_number" to (lastIncomingNumber ?: "")
                    )
                    Log.i(TAG, "Incoming call missed detected on phone: $missedPayload")
                    runOnUiThread {
                        eventSink?.success(missedPayload)
                        methodChannel?.invokeMethod("onIncomingCallMissed", missedPayload)
                    }
                    lastIncomingNumber = null
                }

                // Call has ended

                if (isCallInProgress) {

                    isCallInProgress = false

                    val endedEpochMs = System.currentTimeMillis()

                    val durationSeconds = if (callStartedEpochMs > 0) {

                        ((endedEpochMs - callStartedEpochMs) / 1000).toInt()

                    } else {

                        0

                    }



                    val payload = mapOf(

                        "event" to "call_ended",

                        "started_at" to callStartedEpochMs,

                        "ended_at" to endedEpochMs,

                        "duration_seconds" to durationSeconds

                    )

                    runOnUiThread { eventSink?.success(payload) }



                    // Reset state

                    callStartedEpochMs = 0L

                    lastPlacedNumber = null



                    // Attempt bringing app to front

                    handler.postDelayed({

                        bringAppToFront()

                    }, 500L)

                }

            }



            TelephonyManager.CALL_STATE_RINGING -> {

                isIncomingRinging = true

                Log.i(TAG, "Incoming call ringing on phone")

            }

        }

    }



    private fun bringAppToFront(title: String = "Upcoming Call in 30s", message: String = "Tap to review lead details."): Boolean {

        // 1. Post High-Priority FullScreenIntent Notification ONLY if not already in the app

        if (!isActivityResumed) {

            postOutcomeNotification(title, message)

        }



        // 2. Direct activity launch

        return try {

            val intent = Intent(this, MainActivity::class.java).apply {

                action = Intent.ACTION_MAIN

                addCategory(Intent.CATEGORY_LAUNCHER)

                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP)

            }

            startActivity(intent)

            true

        } catch (e: Exception) {

            false

        }

    }



    private fun postOutcomeNotification(title: String = "Call ended", message: String = "Tap to log the call outcome and continue") {

        val launchIntent = Intent(this, MainActivity::class.java).apply {

            action = "com.example.leadlens.ACTION_CALL_OUTCOME"

            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP

            pendingOutcomePayload?.forEach { (k, v) ->

                when (v) {

                    is Int -> putExtra(k, v)

                    is String -> putExtra(k, v)

                    is Long -> putExtra(k, v)

                    is Boolean -> putExtra(k, v)

                }

            }

        }

        val pendingIntent = PendingIntent.getActivity(

            this,

            OUTCOME_NOTIFICATION_ID,

            launchIntent,

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {

                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

            } else {

                PendingIntent.FLAG_UPDATE_CURRENT

            }

        )



        val notification = NotificationCompat.Builder(this, OUTCOME_NOTIFICATION_CHANNEL_ID)

            .setContentTitle(title)

            .setContentText(message)

            .setSmallIcon(android.R.drawable.stat_sys_phone_call)

            .setPriority(NotificationCompat.PRIORITY_MAX)

            .setCategory(NotificationCompat.CATEGORY_CALL)

            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

            .setAutoCancel(true)

            .setContentIntent(pendingIntent)

            .setFullScreenIntent(pendingIntent, true)

            .build()



        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        manager.notify(OUTCOME_NOTIFICATION_ID, notification)

    }



    private fun createOutcomeNotificationChannel() {

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {

            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            val existing = manager.getNotificationChannel(OUTCOME_NOTIFICATION_CHANNEL_ID)

            if (existing == null) {

                val channel = NotificationChannel(

                    OUTCOME_NOTIFICATION_CHANNEL_ID,

                    "Call Outcome Alerts",

                    NotificationManager.IMPORTANCE_HIGH

                ).apply {

                    description = "Prompts the agent to log the outcome when a call ends"

                    enableVibration(true)

                }

                manager.createNotificationChannel(channel)

            }

        }

    }



    private fun registerCallStateListener() {

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {

            val callback = object : TelephonyCallback(), TelephonyCallback.CallStateListener {

                override fun onCallStateChanged(state: Int) {

                    handleCallStateChanged(state)

                }

            }

            telephonyCallback = callback

            try {

                telephonyManager?.registerTelephonyCallback(mainExecutor, callback)

            } catch (e: SecurityException) {

                // Will register after permission is granted

            }

        } else {

            legacyPhoneStateListener = object : PhoneStateListener() {

                @Deprecated("Deprecated in Java")

                override fun onCallStateChanged(state: Int, phoneNumber: String?) {

                    if (state == TelephonyManager.CALL_STATE_RINGING && !phoneNumber.isNullOrEmpty()) {
                        lastIncomingNumber = phoneNumber
                    }

                    handleCallStateChanged(state)

                }

            }

            try {

                telephonyManager?.listen(legacyPhoneStateListener, PhoneStateListener.LISTEN_CALL_STATE)

            } catch (e: SecurityException) {

                // Will register after permission is granted

            }

        }

    }



    private fun getAvailableSimCards(): List<Map<String, Any?>> {

        val result = mutableListOf<Map<String, Any?>>()

        if (ActivityCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) {

            return result

        }



        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {

            val subManager = getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager

            val subList: List<SubscriptionInfo>? = subManager?.activeSubscriptionInfoList

            subList?.forEach { info ->

                result.add(

                    mapOf(

                        "subscriptionId" to info.subscriptionId,

                        "simSlotIndex" to info.simSlotIndex,

                        "displayName" to (info.displayName?.toString() ?: "SIM ${info.simSlotIndex + 1}"),

                        "carrierName" to (info.carrierName?.toString() ?: "Unknown Carrier")

                    )

                )

            }

        }

        return result

    }



    private fun openBatteryOptimizationSettings() {

        try {

            val intent = Intent().apply {

                action = Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS

                flags = Intent.FLAG_ACTIVITY_NEW_TASK

            }

            startActivity(intent)

        } catch (e: Exception) {

            try {

                val intent = Intent(Settings.ACTION_SETTINGS).apply {

                    flags = Intent.FLAG_ACTIVITY_NEW_TASK

                }

                startActivity(intent)

            } catch (_: Exception) {}

        }

    }



    private fun openExactAlarmSettingsScreen() {

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {

            try {

                val intent = Intent().apply {

                    action = Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM

                    data = Uri.parse("package:$packageName")

                    flags = Intent.FLAG_ACTIVITY_NEW_TASK

                }

                startActivity(intent)

            } catch (_: Exception) {}

        }

    }



    override fun onDestroy() {

        super.onDestroy()

        if (currentInstance == this) {

            currentInstance = null

        }

        try {

            unregisterReceiver(leadlensActionReceiver)

        } catch (_: Exception) {}

        callTimeoutRunnable?.let { handler.removeCallbacks(it) }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {

            (telephonyCallback as? TelephonyCallback)?.let {

                telephonyManager?.unregisterTelephonyCallback(it)

            }

        } else {

            legacyPhoneStateListener?.let {

                telephonyManager?.listen(it, PhoneStateListener.LISTEN_NONE)

            }

        }

    }

}

