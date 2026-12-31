package com.brush.wear.ui

import androidx.compose.runtime.mutableStateOf
import com.brush.sync.WatchBrush
import com.brush.wear.BrushQueue
import com.brush.wear.WatchLine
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

    @Test fun `in the list the stroke covers the title and ends just after it, however short`() {
        for (width in listOf(60f, 150f, 300f)) {
            val row = stroke(1f, width, 20f, 47f, end = width + 26)
            assertTrue(row.body.all { it.x0 < 0 && it.x1 > width - 12 && it.x1 <= width + 26 })
            assertTrue(row.edge.all { it.x1 <= width + 26 })
            assertTrue((row.body + row.edge).all { it.cy > -14 && it.cy < 54 })
        }
    }

    @Test fun `painted ones are today's, the latest first, and never among the waiting`() {
        fun brushed(id: String, at: Long, day: String = BrushQueue.dayOf(now)) =
            task(id, done = true).copy(brush = WatchBrush("one", id, at, day, 10))
        val faces = Faces(mutableStateOf(listOf(brushed("a", 1), task("b"), brushed("c", 2), brushed("d", 3, "2001-01-01"))),
            mutableStateOf(true)).also { it.now = now }
        assertEquals(listOf("c", "a"), faces.brushed.map { it.id })
        assertEquals(listOf("b"), faces.waiting.map { it.id })
        faces.painted = Painted(brushed("a", 1), WatchBrush("one", "a", 1, "", 10))
        assertEquals("the one just painted isn't waiting", listOf("b"), faces.waiting.map { it.id })
    }

    private fun line(id: String, painted: Boolean = false) = WatchLine(id, "Thing $id", painted)

    @Test fun `leaving a list with everything painted is done, with some it is kept, with nothing it is nothing`() {
        val some = listOf(line("a", true), line("b", true), line("c"))
        assertEquals(Leaving.DONE, leaving(some.map { it.copy(painted = true) }, emptySet()))
        assertEquals("also when opened that way", Leaving.DONE, leaving(listOf(line("a", true)), setOf("a")))
        assertEquals(Leaving.KEPT, leaving(some, emptySet()))
        assertEquals(Leaving.KEPT, leaving(some, setOf("a")))
        assertEquals("painted before this visit", Leaving.NOTHING, leaving(some, setOf("a", "b")))
        assertEquals("one taken back", Leaving.NOTHING, leaving(some, setOf("a", "b", "c")))
        assertEquals(Leaving.NOTHING, leaving(listOf(line("a")), emptySet()))
        assertEquals(Leaving.NOTHING, leaving(emptyList(), emptySet()))
    }

    @Test fun `what was kept is said on its own task only, until it is brushed or gone`() {
        val list = listOf(line("a", true), line("b"), line("c"))
        val tasks = mutableStateOf(listOf(task("t").copy(list = list), task("u").copy(list = list)))
        val faces = Faces(tasks, mutableStateOf(true))
        assertTrue(faces.kept.isEmpty())
        faces.currentId = "t"
        faces.keptId = "t"
        assertEquals(listOf("b", "c"), faces.kept.map { it.id })
        faces.move(1)
        assertTrue(faces.kept.isEmpty())
        faces.move(-1)
        faces.painted = Painted(faces.task!!, WatchBrush("one", "t", 1, "2026-12-30", 10))
        assertTrue(faces.kept.isEmpty())
    }

    @Test fun `a thing in the middle of a sentence reads as on the phone`() {
        for ((written, said) in listOf("Eggs" to "eggs", "Água com gás" to "água com gás", "Coca-Cola" to "Coca-Cola",
            "USB cable" to "USB cable", "A4 paper" to "A4 paper", "milk" to "milk", "A" to "a")) assertEquals(said, insideSentence(written))
    }

    @Test fun `only kinds with a task waiting are taken`() {
        val tasks = listOf(task("a").copy(kind = "pharmacy"), task("b", done = true).copy(kind = "cafe"), task("c"))
        assertEquals(setOf("pharmacy"), Faces(mutableStateOf(tasks), mutableStateOf(true)).kinds)
    }

    @Test fun `each ring has seven kinds, none twice, each with an icon of its own`() {
        val kinds = QUICK_KINDS.flatten()
        assertEquals(listOf(7, 7), QUICK_KINDS.map { it.size })
        assertEquals(14, kinds.map { PLACE_ICONS.getValue(it) }.toSet().size)
    }

    @Test fun `a long name shrinks to fit the middle of the ring`() {
        for (small in listOf(true, false)) {
            val room = if (small) 162f else 200f
            for (name in listOf("Supermercado", "Ponto de interesse", "Parque infantil", "ATM")) {
                val size = middleSize(name, small)
                assertTrue(size >= 21f)
                assertTrue(size * 0.6f * name.split(' ').maxOf { it.length } <= room + 0.01f)
            }
        }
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
                        add(at.waitingY to at.waitingSize * scale * 1.3f)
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
                // "I kept…" takes two lines, above "No need".
                if (!hint) assertTrue(at.subY + (at.subSize - 1) * (if (large) 1.3f else 1f) * 1.2f * 2 <= at.waitingY)
            }
    }
}
