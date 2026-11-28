package dev.kiste.korb

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // App-local plugins must be registered before the bridge starts.
        registerPlugin(KorbBridgePlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
