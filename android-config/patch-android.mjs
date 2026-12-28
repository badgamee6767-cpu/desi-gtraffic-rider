import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');

if (!fs.existsSync(androidDir)) {
  console.error('[patch-android] android/ directory not found. Run `npx cap add android` first.');
  process.exit(1);
}

// 1. Patch AndroidManifest.xml for sensorLandscape fullscreen & hardware acceleration
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  if (!manifest.includes('android:hardwareAccelerated=')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:hardwareAccelerated="true"'
    );
  }

  if (manifest.includes('<activity') && !manifest.includes('android:screenOrientation=')) {
    manifest = manifest.replace(
      /<activity\b/,
      '<activity\n            android:screenOrientation="sensorLandscape"'
    );
  } else {
    manifest = manifest.replace(
      /android:screenOrientation="[^"]*"/,
      'android:screenOrientation="sensorLandscape"'
    );
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('[patch-android] Patched AndroidManifest.xml (sensorLandscape + hardwareAccelerated).');
}

// 2. Patch styles.xml for obsidian dark fullscreen background
const stylesPath = path.join(androidDir, 'app', 'src', 'main', 'res', 'values', 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('android:windowFullscreen')) {
    styles = styles.replace(
      '</style>',
      '        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowBackground">#05070c</item>\n        <item name="android:navigationBarColor">#05070c</item>\n        <item name="android:statusBarColor">#05070c</item>\n    </style>'
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('[patch-android] Patched styles.xml (obsidian fullscreen theme).');
  }
}

// 3. Patch MainActivity.java to keep screen on and hide system bars (immersive sticky mode)
const mainJavaDir = path.join(androidDir, 'app', 'src', 'main', 'java');
const findMainActivity = (dir) => {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
};

const mainActivityPath = findMainActivity(mainJavaDir);
if (mainActivityPath) {
  let src = fs.readFileSync(mainActivityPath, 'utf8');
  if (!src.includes('FLAG_KEEP_SCREEN_ON')) {
    const pkgMatch = src.match(/^package\s+([^;]+);/m);
    const pkgLine = pkgMatch ? pkgMatch[0] : 'package com.desihighway.rider;';
    const updated = `${pkgLine}

import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
                new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        );
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }
}
`;
    fs.writeFileSync(mainActivityPath, updated, 'utf8');
    console.log('[patch-android] Patched MainActivity.java (immersive fullscreen + keepScreenOn).');
  }
}

// 4. Copy generated app icons into Android mipmap launcher folders
const icon192 = path.join(rootDir, 'public', 'pwa-192x192.png');
const icon512 = path.join(rootDir, 'public', 'pwa-512x512.png');
const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
const mipmapFolders = [
  'mipmap-mdpi',
  'mipmap-hdpi',
  'mipmap-xhdpi',
  'mipmap-xxhdpi',
  'mipmap-xxxhdpi',
];

for (const folder of mipmapFolders) {
  const targetDir = path.join(resDir, folder);
  if (!fs.existsSync(targetDir)) continue;
  const sourceIcon =
    folder === 'mipmap-xxxhdpi' || folder === 'mipmap-xxhdpi' ? icon512 : icon192;
  if (fs.existsSync(sourceIcon)) {
    fs.copyFileSync(sourceIcon, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(sourceIcon, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(sourceIcon, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
}
console.log('[patch-android] Copied launcher icons into Android mipmap folders.');
