package com.brush.wear.ui

import com.brush.wear.WatchTask
import org.junit.Assert.*
import org.junit.Test

class FacesTest {
    private val now = 1_000_000_000L
    private fun task(id: String, near: Long? = null, done: Boolean = false) = WatchTask(
        "one", "phone", id, id, done, places = if (near == null) emptyList() else listOf("Farmácia Sá"), nearAt = near ?: 0L,
    )
    private fun ids(tasks: List<WatchTask>, painted: String? = null, connected: Boolean = true) =
        openTasks(tasks, painted, now, connected).map { it.id }

    @Test fun `what is close by comes first and the rest keep the phone's order`() {
        assertEquals(listOf("c", "a", "b", "d"), ids(listOf(task("a"), task("b"), task("c", now), task("d"))))
    }

    @Test fun `nothing claims to be close once the news is old or the phone is away`() {
        val old = task("b", now - NEAR_FOR_MS)
        assertEquals(listOf("a", "b"), ids(listOf(task("a"), old)))
        assertFalse(old.isNear(now, true))
        assertTrue(task("b", now - NEAR_FOR_MS + 1).isNear(now, true))
        assertEquals(listOf("a", "b"), ids(listOf(task("a"), task("b", now)), connected = false))
    }

    @Test fun `a painted task stays until it leaves and older ones are gone`() {
        val tasks = listOf(task("a", done = true), task("b", done = true), task("c"))
        assertEquals(listOf("b", "c"), ids(tasks, painted = "b"))
        assertEquals(listOf("c"), ids(tasks))
    }

    @Test fun `the next task follows the painted one, or the one before it at the end`() {
        val open = listOf(task("a"), task("b"), task("c"))
        assertEquals("b", afterLeaving(open, 0))
        assertEquals("b", afterLeaving(open, 2))
        assertNull(afterLeaving(open.take(1), 0))
    }

    @Test fun `the stroke starts empty, grows with the finger and ends past the screen`() {
        assertTrue(stroke(0f, 450f, 189f, 130f).body.isEmpty())
        val half = stroke(0.5f, 450f, 189f, 130f).body
        val full = stroke(1f, 450f, 189f, 130f).body
        assertTrue(half.zip(full).all { (a, b) -> a.x1 < b.x1 })
        assertTrue(full.all { it.x0 < 0 && it.x1 > 450f })
    }

    @Test fun `nothing on a face sits on top of something else`() {
        for (width in listOf(192f, 207f, 225f, 240f)) for (large in listOf(false, true))
            for (notice in listOf(false, true)) for (painted in listOf(false, true)) {
                val at = layoutFor(width, large, notice, painted)
                val rows = buildList {
                    if (at.showClock) add(at.clockY to at.clockSize * 1.2f)
                    if (notice) add(at.noticeY to at.noticeH)
                    if (at.showIcon) add(at.iconY to at.iconSize)
                    add(at.titleY to at.titleH)
                    // The words of the place and the ring itself, not the roomier touch targets.
                    add(at.subY + 12 to 36f)
                    add(at.circleY + 12 to 48f)
                    if (!painted) add(at.waitingY to at.waitingSize * 1.3f)
                }
                rows.zipWithNext { (y, height), (next, _) ->
                    assertTrue("$width $large $notice $painted: ${y + height} > $next", y + height <= next + 2)
                }
                assertTrue(at.waitingY + at.waitingSize * 1.3f < at.width)
            }
    }
}
