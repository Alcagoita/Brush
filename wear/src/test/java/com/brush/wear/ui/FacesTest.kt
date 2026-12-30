package com.brush.wear.ui

import androidx.compose.runtime.mutableStateOf
import com.brush.sync.WatchBrush
import com.brush.wear.WatchPlace
import com.brush.wear.WatchTask
import org.junit.Assert.*
import org.junit.Test

class FacesTest {
    private val now = 1_000_000_000L
    private fun task(id: String, near: Long? = null, close: Long? = null, done: Boolean = false) = WatchTask(
        "one", "phone", id, id, done, near = near != null, nearAt = near ?: close ?: 0L,
        places = if (near == null && close == null) emptyList() else listOf(WatchPlace("Farmácia Sá", "40 m")),
    )
    private fun ids(tasks: List<WatchTask>, painted: String? = null, connected: Boolean = true) =
        openTasks(tasks, painted, now, connected).map { it.id }

    @Test fun `what is close by comes first and the rest keep the phone's order`() {
        assertEquals(listOf("c", "a", "b", "d"), ids(listOf(task("a"), task("b"), task("c", now), task("d"))))
    }

    @Test fun `what is close comes after what is here and before the rest`() {
        val tasks = listOf(task("a"), task("b", close = now), task("c", now), task("d", close = now), task("e"))
        assertEquals(listOf("c", "b", "d", "a", "e"), ids(tasks))
        assertFalse(tasks[1].isNear(now, true))
        assertTrue(tasks[1].isClose(now, true))
        assertFalse(task("b", close = now - NEAR_FOR_MS).isClose(now, true))
        assertEquals(listOf("a", "b", "c", "d", "e"), ids(tasks, connected = false))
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

    @Test fun `every task can be reached, there and back, with the same gesture`() {
        val faces = Faces(mutableStateOf(listOf(task("a"), task("b"), task("c"), task("d"))), mutableStateOf(true))
        val turn = faces::move // Made once and kept, as the screen keeps its gestures.
        fun walk(by: Int) = List(4) { turn(by); faces.task!!.id }
        assertEquals("a", faces.task!!.id)
        assertEquals(listOf("b", "c", "d", "d"), walk(1))
        assertFalse(turn(1))
        assertEquals(listOf("c", "b", "a", "a"), walk(-1))
        assertFalse(turn(-1))
    }

    @Test fun `a new list keeps the user on their task, and moving goes on from there`() {
        val list = mutableStateOf(listOf(task("a"), task("b"), task("c")))
        val faces = Faces(list, mutableStateOf(true))
        faces.move(1)
        list.value = listOf(task("x"), task("a"), task("b"), task("c"))
        assertEquals("b", faces.task!!.id)
        faces.move(1)
        assertEquals("c", faces.task!!.id)
        faces.move(-3)
        assertEquals("x", faces.task!!.id)
    }

    @Test fun `a painted task stays in view, then the next one follows, also at the end`() {
        val list = mutableStateOf(listOf(task("a"), task("b"), task("c")))
        val faces = Faces(list, mutableStateOf(true))
        fun paint(id: String) {
            faces.painted = Painted(faces.task!!, WatchBrush("one", id, 1, "2026-12-30", 10))
            list.value = list.value.map { if (it.id == id) it.copy(done = true) else it }
        }
        faces.move(1)
        paint("b")
        assertEquals("b", faces.task!!.id)
        faces.leavePainted()
        assertEquals("c", faces.task!!.id)
        paint("c")
        faces.leavePainted()
        assertEquals("a", faces.task!!.id)
        paint("a")
        // The phone has already dropped it.
        list.value = emptyList()
        assertEquals("a", faces.task!!.id)
        faces.leavePainted()
        assertNull(faces.task)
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
            for (notice in listOf(false, true)) for (painted in listOf(false, true)) for (hint in listOf(false, true)) {
                val at = layoutFor(width, large, notice, painted, hint)
                val rows = buildList {
                    if (at.showClock) add(at.clockY to at.clockSize * 1.2f)
                    if (notice) add(at.noticeY to at.noticeH)
                    if (at.showIcon) add(at.iconY to at.iconSize)
                    add(at.titleY to at.titleH)
                    val scale = if (large) 1.3f else 1f
                    if (painted) {
                        add(at.subY + 12 to 36f)
                        add(at.undoY to at.undoSize * scale * 1.3f)
                    } else {
                        // The name of the place, then its distance.
                        add(at.subY to at.subSize * scale * 1.18f * (at.placeLines + 1))
                        if (hint) add(at.hintY to at.hintSize * scale * 1.2f * 2)
                        else add(at.waitingY to at.waitingSize * scale * 1.3f)
                    }
                }
                rows.zipWithNext { (y, height), (next, _) ->
                    assertTrue("$width $large $notice $painted: ${y + height} > $next", y + height <= next + 2)
                }
                assertTrue(at.waitingY + at.waitingSize * 1.3f * 1.3f < at.width)
            }
    }
}
