/**
 * BrushWearTheme.kt — the phone app's dark colours and font on the watch.
 *
 * Every value is one of darkPalette's in src/theme/tokens.ts.
 * __tests__/wear/watchMatchesApp.test.ts fails when one isn't.
 */

package com.brush.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.wear.compose.material.Colors
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Typography
import com.brush.wear.R

internal object Palette {
    val bg = Color(0xFF0E0E0C)
    val text = Color(0xFFF6F5F2)
    val quiet = Color(0xFFC8C3B8) // farText
    val muted = Color(0xFF96968F)
    val accent = Color(0xFFD4955A)
    val paint = Color(0xFFE8A86A) // haloPlace: wet paint, brighter than the accent
    val nearTint = Color(0xFF2A1E12)
    val nearText = Color(0xFFDBA87A)
}

private val Geist = FontFamily(
    Font(R.font.geist_regular, FontWeight.Normal),
    Font(R.font.geist_medium, FontWeight.Medium),
    Font(R.font.geist_semibold, FontWeight.SemiBold),
)

@Composable
fun BrushWearTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colors = Colors(
            primary = Palette.accent,
            background = Palette.bg,
            onBackground = Palette.text,
        ),
        typography = Typography(defaultFontFamily = Geist),
        content = content,
    )
}
