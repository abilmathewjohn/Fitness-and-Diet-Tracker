package com.fittrack.kerala;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Handle the splash screen transition.
        androidx.core.splashscreen.SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        
        // Make the app full screen / edge-to-edge for better UI/UX
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    }
}
