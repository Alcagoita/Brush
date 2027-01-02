package com.brush.wear

import com.brush.sync.WatchPaint
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

/** KAN-710 — the things on a task's list, painted here and on the phone. */
class TaskThingsTest {
    private val repo = TaskRepository
    private var saved: String? = null
    private val now = 1_800_000_000_000L
    private val task get() = repo.tasks.value.single()
    private val painted get() = task.list.filter { it.painted }.map { it.id }

    private fun phone(vararg paintedAt: Pair<String, Long>, off: Map<String, Long> = emptyMap(), writtenAt: Long = 0, extra: String = "") =
        PhoneList("one", "phone", """[{"id":"t1","title":"Shop"$extra,"list":[${
            listOf("a", "b", "c").joinToString(",") { id ->
                val at = paintedAt.toMap()[id]
                val offAt = off[id]
                """{"id":"$id","text":"Thing $id"${if (at != null) ""","painted":true,"paintedAt":$at""" else if (offAt != null) ""","painted":false,"paintedAt":$offAt""" else ""}}"""
            }
        }]}]""", writtenAt)

    private fun restart(list: PhoneList = phone()) {
        repo.queue = BrushQueue(saved) { saved = it; true }
        repo.restoreStoredTasks { it(list) }
    }
    private fun paint(id: String, on: Boolean = true, at: Long = now) = repo.paint("t1", id, on, at)

    @Before fun setup() = restart()
    @After fun cleanup() { repo.queue = null; repo.update(null) }

    @Test fun `the list comes in the phone's order, and a task without one has none`() {
        assertEquals(listOf("Thing a", "Thing b", "Thing c"), task.list.map { it.text })
        repo.update(PhoneList("one", "phone", """[{"id":"t1","title":"Shop"}]"""))
        assertTrue(task.list.isEmpty())
        assertFalse(task.allPainted)
    }

    @Test fun `what was seen on a walk comes by name, and an older phone sends none`() {
        repo.update(PhoneList("one", "phone", """[{"id":"t1","title":"See landmarks","seen":["Jerónimos @ana","Torre"]}]"""))
        assertEquals(listOf("Jerónimos @ana", "Torre"), task.seen)
        assertTrue(task.list.isEmpty())
        repo.update(PhoneList("one", "phone", """[{"id":"t1","title":"See landmarks"}]"""))
        assertTrue(task.seen.isEmpty())
    }

    @Test fun `painted with the phone away, the same after a restart, and sent once the phone is back`() {
        val milk = paint("a")!!
        val eggs = paint("b")!!
        assertEquals(eggs, repo.paint("t1", "b", false, now + 1)!!.copy(painted = true, at = now))
        restart()
        assertEquals(listOf("a"), painted)
        assertEquals(listOf(milk, eggs.copy(painted = false, at = now + 1)), repo.queue!!.waitingPaints())
        assertEquals("phone", repo.queue!!.phoneFor(milk))
        assertNull("only the latest change to a line is sent", repo.queue!!.phoneFor(eggs))
        assertTrue(repo.acknowledge(milk, now + 10))
        assertNull("not sent again", repo.queue!!.phoneFor(milk))
        // The phone's list was written before it had it.
        repo.update(phone())
        assertEquals(listOf("a"), painted)
    }

    @Test fun `an answer to an older change does not count for the newer one`() {
        val on = paint("a")!!
        val off = repo.paint("t1", "a", false, now + 1)!!
        assertTrue(repo.acknowledge(on))
        assertEquals("phone", repo.queue!!.phoneFor(off))
        assertTrue(painted.isEmpty())
    }

    @Test fun `different lines painted on the phone and here are all painted`() {
        paint("a")
        repo.update(phone("b" to now + 5))
        assertEquals(listOf("a", "b"), painted)
    }

    @Test fun `the newest change to a line wins`() {
        paint("a")
        repo.update(phone(off = mapOf("a" to now + 5)))
        assertTrue(painted.isEmpty())
        repo.update(phone("a" to now - 5))
        assertEquals(listOf("a"), painted)
        // A tap here is the newest, even when the phone's clock is ahead.
        repo.update(phone("b" to now + 60_000))
        assertEquals(now + 60_001, paint("b", on = false)!!.at)
        assertFalse("b" in painted)
    }

    @Test fun `what the phone's list says by itself is forgotten`() {
        val milk = paint("a")!!
        repo.acknowledge(milk, now + 1)
        repo.update(phone("a" to now))
        assertFalse(saved!!.contains("Thing") || saved!!.contains("paint"))
        assertEquals(listOf("a"), painted)
        // One the phone did not take, as the line was changed later there, or the task is gone.
        repo.acknowledge(paint("b")!!, now)
        repo.update(phone(off = mapOf("b" to now + 1)))
        assertFalse("b" in painted)
        repo.acknowledge(repo.paint("t1", "b", true, now + 2)!!, now)
        repo.update(PhoneList("one", "phone", "[]"))
        assertFalse(saved!!.contains("paint"))
    }

    @Test fun `a phone whose clock is ahead does not make paint it has yet to show disappear`() {
        repo.acknowledge(paint("a")!!, now)
        repo.update(phone(writtenAt = now + 3_600_000))
        assertEquals(listOf("a"), painted)
        repo.update(phone("a" to now, writtenAt = now + 3_600_001))
        assertEquals(listOf("a"), painted)
        assertFalse(saved!!.contains("paint"))
    }

    @Test fun `a list with no room in the message stays as it was, and one taken away goes`() {
        val omitted = PhoneList("one", "phone", """[{"id":"t1","title":"Shop","listOmitted":true}]""")
        listOf("a", "b", "c").forEach { repo.acknowledge(paint(it)!!, now) }
        repo.update(omitted)
        assertEquals(listOf("a", "b", "c"), painted)
        assertEquals("t1", repo.finished()!!.id)
        // Started again, the watch no longer knows the list, and waits to hear of it.
        repo.update(null)
        restart(omitted)
        assertTrue(task.list.isEmpty())
        assertNull(repo.finished())
        repo.update(phone("a" to now, "b" to now, "c" to now))
        assertEquals("t1", repo.finished()!!.id)
        repo.update(PhoneList("one", "phone", """[{"id":"t1","title":"Shop"}]"""))
        assertTrue(task.list.isEmpty())
        assertNull(repo.finished())
    }

    @Test fun `opened again with everything painted, closing the app marks it done too`() {
        listOf("a", "b", "c").forEach { paint(it) }
        val brush = repo.brush(task)!!
        repo.unbrush(brush, undoMs = 5_000, now = brush.at + 1)
        assertNull("undone, it stays open", repo.finished())
        repo.opened("t1")
        restart()
        assertEquals("t1", repo.finished()!!.id)
        repo.paint("t1", "c", false, now + 1)
        repo.opened("t1")
        assertNull(repo.finished())
    }

    @Test fun `what is sent about a line is its latest change, whichever was asked for`() {
        val on = paint("a")!!
        val off = repo.paint("t1", "a", false, now + 1)!!
        assertEquals(off, repo.queue!!.newest(on))
        repo.acknowledge(off)
        assertNull(repo.queue!!.newest(on))
    }

    @Test fun `nothing is painted when it can't be saved, twice the same, or on a line that is gone`() {
        assertNull(repo.paint("t1", "x", true))
        assertNull(repo.paint("other", "a", true))
        paint("a")
        assertNull(paint("a"))
        repo.queue = BrushQueue(null) { false }
        assertNull(paint("b"))
        assertEquals(listOf("a"), painted)
    }

    @Test fun `new lines from the phone come in after the ones there`() {
        paint("a")
        repo.update(PhoneList("one", "phone", phone().json.replace("}]}]", "},{\"id\":\"d\",\"text\":\"Salt\"}]}]")))
        assertEquals(listOf("a", "b", "c", "d"), task.list.map { it.id })
        assertEquals(listOf("a"), painted)
    }

    @Test fun `the whole task can be brushed with some painted, and undone with its lines as they were`() {
        paint("a")
        val brush = repo.brush(task)!!
        assertTrue(task.done)
        assertEquals("one brush, whatever is on it", listOf(brush), repo.queue!!.waiting())
        assertTrue(repo.unbrush(brush, undoMs = 5_000, now = brush.at + 1))
        assertFalse(task.done)
        assertEquals(listOf("a"), painted)
    }

    @Test fun `undone after the phone took it off its list, it still has its lines`() {
        repo.acknowledge(paint("a")!!, now)
        val brush = repo.brush(task)!!
        repo.acknowledge(brush, now = brush.at + 1)
        restart(PhoneList("one", "phone", "[]", writtenAt = now + BrushQueue.SETTLE_MS * 2))
        assertTrue(repo.unbrush(brush, undoMs = 0))
        assertEquals(listOf("Thing a", "Thing b", "Thing c"), task.list.map { it.text })
        assertEquals(listOf("a"), painted)
    }

    @Test fun `closed on a list painted to the end, its task is marked done the next time`() {
        paint("a"); paint("b")
        assertNull(repo.finished())
        paint("c")
        restart()
        assertEquals("t1", repo.finished()!!.id)
        val brush = repo.brush(repo.finished()!!)!!
        assertNull(repo.finished())
        // Taken back, it stays open until the list is left again.
        repo.unbrush(brush, undoMs = 5_000, now = brush.at + 1)
        assertTrue(task.allPainted)
        restart()
        assertNull(repo.finished())
    }

    @Test fun `not when a line was taken back, or something new came, or it is gone from the phone`() {
        listOf("a", "b", "c").forEach { paint(it) }
        repo.paint("t1", "c", false, now + 1)
        assertNull(repo.finished())
        repo.paint("t1", "c", true, now + 2)
        repo.update(PhoneList("one", "phone", phone().json.replace("}]}]", "},{\"id\":\"d\",\"text\":\"Salt\"}]}]")))
        assertNull(repo.finished())
        repo.update(phone())
        assertNull("the visit is over", repo.finished())
        repo.paint("t1", "c", false, now + 3)
        repo.paint("t1", "c", true, now + 4)
        repo.update(PhoneList("one", "phone", "[]"))
        assertNull(repo.finished())
    }

    @Test fun `another account sees none of it`() {
        paint("a")
        repo.update(phone().copy(uid = "two"))
        assertTrue(painted.isEmpty())
        repo.update(phone())
        assertEquals(listOf("a"), painted)
    }

    @Test fun `the phone takes a line once, and only news`() {
        val paint = WatchPaint("one", "t1", "a", true, now)
        fun held(vararg line: Pair<String, Any>) = mapOf<String, Any>("list" to mapOf("a" to mapOf(*line)))
        assertEquals(paint, WatchPaint.decode(paint.encode()))
        assertTrue(paint.shouldRecord(held("text" to "Milk", "at" to 1L)))
        assertTrue(paint.shouldRecord(held("text" to "Milk", "paintedAt" to now - 1)))
        assertFalse("sent twice", paint.shouldRecord(held("text" to "Milk", "paintedAt" to now)))
        assertFalse("changed later on the phone", paint.shouldRecord(held("text" to "Milk", "paintedAt" to now + 1)))
        assertFalse("taken out on the phone", paint.shouldRecord(held("painted" to true)))
        assertFalse(paint.shouldRecord(mapOf("title" to "Shop")))
        assertFalse("deleted", paint.shouldRecord(null))
        assertTrue("brushed meanwhile", paint.shouldRecord(held("text" to "Milk") + ("done" to true)))
    }

    @Test fun `a message that could write anywhere else is let go`() {
        val good = WatchPaint("one", "t1", "a", true, now)
        listOf(good.copy(line = "a.b"), good.copy(line = ""), good.copy(task = "t/1"), good.copy(task = ".."),
            good.copy(uid = "o/n"), good.copy(uid = ""), good.copy(at = 0)).forEach { assertNull(WatchPaint.decode(it.encode())) }
        assertNull(WatchPaint.decode("{}"))
    }
}
