package com.vydia.RNUploader

import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter
import net.gotev.uploadservice.data.UploadInfo
import net.gotev.uploadservice.exceptions.UploadError
import net.gotev.uploadservice.exceptions.UserCancelledUploadException
import net.gotev.uploadservice.network.ServerResponse
import net.gotev.uploadservice.observer.request.RequestObserverDelegate

class GlobalRequestObserverDelegate(
  private val reactContext: ReactApplicationContext
) : RequestObserverDelegate {

  override fun onCompleted(context: Context, uploadInfo: UploadInfo) {
    UploadRegistry.onFinished(uploadInfo.uploadId)
  }

  override fun onCompletedWhileNotObserving() = Unit

  override fun onError(context: Context, uploadInfo: UploadInfo, exception: Throwable) {
    UploadRegistry.onFinished(uploadInfo.uploadId)

    if (exception is UserCancelledUploadException) {
      val params = Arguments.createMap().apply { putString("id", uploadInfo.uploadId) }
      sendEvent("cancelled", params)
      return
    }

    val params = Arguments.createMap().apply {
      putString("id", uploadInfo.uploadId)
      if (exception is UploadError) {
        // The server answered with an error status (4xx/5xx): pass the whole response through,
        // so JS can show the message sent by the back end.
        putString("error", "HTTP ${exception.serverResponse.code}")
        putServerResponse(exception.serverResponse)
      } else {
        putString("error", exception.message ?: "Unknown exception")
      }
    }
    sendEvent("error", params)
  }

  override fun onProgress(context: Context, uploadInfo: UploadInfo) {
    UploadRegistry.onProgress(
      uploadInfo.uploadId,
      uploadInfo.progressPercent,
      uploadInfo.uploadedBytes,
      uploadInfo.totalBytes
    )
    val params = Arguments.createMap().apply {
      putString("id", uploadInfo.uploadId)
      putInt("progress", uploadInfo.progressPercent) // 0-100
    }
    sendEvent("progress", params)
  }

  override fun onSuccess(context: Context, uploadInfo: UploadInfo, serverResponse: ServerResponse) {
    UploadRegistry.onFinished(uploadInfo.uploadId)
    val params = Arguments.createMap().apply {
      putString("id", uploadInfo.uploadId)
      putServerResponse(serverResponse)
    }
    sendEvent("completed", params)
  }

  private fun WritableMap.putServerResponse(serverResponse: ServerResponse) {
    val headers = Arguments.createMap().apply {
      serverResponse.headers.forEach { (key, value) -> putString(key.lowercase(), value) }
    }
    putInt("responseCode", serverResponse.code)
    putString("responseBody", serverResponse.bodyString)
    putMap("responseHeaders", headers)
  }

  private fun sendEvent(eventName: String, params: WritableMap) {
    if (!reactContext.hasActiveReactInstance()) return
    reactContext.emitDeviceEvent("$EVENT_PREFIX$eventName", params)
  }

  private companion object {
    const val EVENT_PREFIX = "RNFileUploader-"
  }
}
