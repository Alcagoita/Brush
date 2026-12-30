package com.brush.wear

import com.brush.sync.WatchBrush
import com.brush.sync.WatchNewTask
import java.util.Calendar
import java.util.TimeZone
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class TaskRepositoryTest {
    private val repo = TaskRepository
    private var saved: String? = null
    private val list = PhoneList("one", "phone", """[{"id":"t1","title":"Milk"}]""")
    private val task get() = repo.tasks.value.single()
    private val open get() = repo.tasks.value.filter { !it.done }
    private fun restart() {
        repo.queue = BrushQueue(saved) { saved = it; true }
        repo.restoreStoredTasks { restore -> restore(list) }
    }

    @Before fun setup() {
        restart()
    }

    @After fun cleanup() {
        repo.queue = null
        repo.update(null)
    }

    @Test fun `a live sign-out wins over a delayed stored list`() {
        repo.restoreStoredTasks { restore ->
            repo.update(null)
            restore(list)
        }
        assertTrue(repo.tasks.value.isEmpty())
    }

    @Test fun `a missing item clears the previous list`() {
        repo.restoreStoredTasks { it(null) }
        assertTrue(repo.tasks.value.isEmpty())
    }

    @Test fun `offline brush survives stale lists and a restart until the phone replies`() {
        val brush = repo.brush(task)!!
        assertTrue(task.done)
        repo.update(list)
        assertTrue(task.done)
        repo.update(null)
        restart()
        assertTrue(task.done)
        assertEquals(brush, repo.queue!!.waiting().single())
        assertEquals("phone", repo.queue!!.phoneFor(brush))
        assertTrue(repo.acknowledge(brush))
        restart()
        assertTrue(repo.queue!!.waiting().isEmpty())
        // Painted for the rest of the day, also once the phone's list drops it.
        assertTrue(task.done)
        repo.update(list.copy(json = "[]"))
        assertEquals("Milk", task.title)
        assertEquals(brush, task.brush)
        // An older list, written before the phone had the brush, can't open it again.
        repo.update(list)
        assertTrue(task.done)
        repo.update(undone(brush.at))
        assertFalse(task.done)
    }

    @Test fun `brush during stored read cannot be overwritten or sent twice`() {
        val before = task
        repo.restoreStoredTasks { restore ->
            repo.brush(before)
            restore(list)
        }
        assertNull(repo.brush(before))
        assertTrue(task.done)
        assertTrue(repo.acknowledge(repo.queue!!.waiting().single()))
        assertTrue(open.isEmpty())
    }

    @Test fun `list removal before reply still allows a later phone undo`() {
        val brush = repo.brush(task)!!
        repo.update(list.copy(json = "[]"))
        assertEquals(brush, repo.queue!!.waiting().single())
        assertTrue(repo.acknowledge(brush))
        repo.update(undone(brush.at))
        assertFalse(task.done)
    }

    private fun undone(at: Long) = list.copy(
        json = """[{"id":"t1","title":"Milk","lastWatchBrushAt":$at}]"""
    )

    @Test fun `receipt distinguishes a direct phone undo from stale open lists`() {
        val brush = repo.brush(task)!!
        assertTrue(repo.acknowledge(brush))
        repo.update(undone(brush.at - 1))
        assertTrue(open.isEmpty())
        repo.update(undone(brush.at))
        assertFalse(task.done)
        assertNotNull(repo.brush(task))
    }

    @Test fun `undo list before reply stays pending until acknowledged`() {
        val brush = repo.brush(task)!!
        repo.update(undone(brush.at))
        assertTrue(repo.acknowledge(brush))
        assertFalse(task.done)
    }

    @Test fun `duplicate replies preserve retained receipts and restored rows`() {
        val brush = repo.brush(task)!!
        assertTrue(repo.acknowledge(brush))
        val receipt = saved
        assertTrue(repo.acknowledge(brush))
        assertEquals(receipt, saved)
        restart()
        assertTrue(open.isEmpty())
        repo.update(undone(brush.at))
        assertTrue(repo.acknowledge(brush))
        assertFalse(task.done)
    }

    @Test fun `failed save leaves the task available`() {
        repo.queue = BrushQueue(null) { false }
        assertNull(repo.brush(task))
        assertFalse(task.done)
    }

    @Test fun `a pending brush and its reply cannot affect the next account`() {
        val old = task
        val brush = repo.brush(old)!!
        repo.update(list.copy(uid = "two"))
        assertNull(repo.brush(old))
        assertFalse(task.done)
        repo.acknowledge(brush)
        assertFalse(task.done)
    }

    @Test fun `local day and hour survive delivery across midnight UTC`() {
        val local = Calendar.getInstance(TimeZone.getTimeZone("GMT+09:00"))
        local.set(2026, Calendar.DECEMBER, 30, 0, 15)
        val brush = WatchBrush.capture("one", "t1", local)
        assertEquals("2026-12-30", brush.day)
        assertEquals(0, brush.hour)
        assertEquals(local.timeInMillis, brush.at)
        assertEquals(brush, WatchBrush.decode(brush.encode()))
        assertNull(WatchBrush.decode(brush.copy(day = "2026-02-30").encode()))
        assertNull(WatchBrush.decode(brush.copy(hour = 24).encode()))
        assertNull(WatchBrush.decode(brush.copy(id = "a/b").encode()))
        assertNull(WatchBrush.decode("t1"))
    }

    @Test fun `wrong owner missing task and duplicate delivery cannot change a task`() {
        val brush = WatchBrush.capture("one", "t1")
        assertFalse(brush.belongsTo(null))
        assertFalse(brush.belongsTo("two"))
        assertTrue(brush.belongsTo("one"))
        assertFalse(brush.shouldRecord(null))
        assertFalse(brush.shouldRecord(mapOf("kind" to "keepsake")))
        assertTrue(brush.shouldRecord(mapOf("done" to true)))
        assertTrue(brush.shouldRecord(mapOf("done" to true, "lastWatchBrushAt" to brush.at - 1)))
        assertFalse(brush.shouldRecord(mapOf("done" to true, "lastWatchBrushAt" to brush.at + 1)))
        assertFalse(brush.shouldRecord(mapOf("done" to false, "lastWatchBrushAt" to brush.at)))
        assertTrue(brush.shouldRecord(mapOf("done" to false)))
    }

    @Test fun `a brush taken back at once never leaves the watch`() {
        val brush = repo.brush(task)!!
        assertTrue(repo.unbrush(brush, 5_000, now = brush.at + 4_999))
        assertFalse(task.done)
        // Nothing is left to send, now or after a restart.
        assertTrue(repo.queue!!.waiting().isEmpty())
        restart()
        assertFalse(task.done)
        assertNotNull(repo.brush(task))
    }

    @Test fun `later, the undo is kept until the phone has it, also through a restart`() {
        val brush = repo.brush(task)!!
        assertTrue(repo.acknowledge(brush))
        repo.update(list.copy(json = "[]"))
        assertTrue(repo.unbrush(brush, 5_000, now = brush.at + 60_000))
        assertFalse("open again at once", task.done)
        assertTrue(repo.queue!!.isUndo(brush))
        restart()
        repo.update(list.copy(json = "[]"))
        assertEquals(brush, repo.queue!!.waiting().single())
        assertFalse(task.done)
        assertFalse("only once", repo.unbrush(brush, 5_000, now = brush.at + 60_000))
    }

    @Test fun `an answer to the brush is not an answer to its undo`() {
        val brush = repo.brush(task)!!
        // On its way to the phone when the user takes it back.
        assertTrue(repo.unbrush(brush, 5_000, now = brush.at + 5_000))
        repo.acknowledge(brush, undo = false)
        assertEquals("phone", repo.queue!!.phoneFor(brush))
        repo.acknowledge(brush, undo = true)
        assertNull(repo.queue!!.phoneFor(brush))
        assertFalse(task.done)
    }

    @Test fun `a task that came back stays until the phone lists it or has clearly let it go`() {
        val brush = repo.brush(task)!!
        repo.acknowledge(brush)
        val empty = list.copy(json = "[]")
        repo.update(empty)
        repo.unbrush(brush, 5_000, now = brush.at + 60_000)
        repo.acknowledge(brush, undo = true, now = 1_000_000)
        repo.update(empty.copy(writtenAt = 1_000_000 + BrushQueue.SETTLE_MS))
        assertFalse("the phone may not have reloaded yet", task.done)
        repo.update(empty.copy(writtenAt = 1_000_001 + BrushQueue.SETTLE_MS))
        assertTrue(repo.tasks.value.isEmpty())
    }

    @Test fun `brushed again before the phone heard the undo, taking it back still tells the phone`() {
        val first = repo.brush(task)!!
        repo.acknowledge(first)
        repo.unbrush(first, 0, now = first.at + 1)
        Thread.sleep(2)
        val second = repo.brush(task)!!
        assertTrue(repo.unbrush(second, 5_000, now = second.at))
        assertTrue(repo.queue!!.isUndo(second))
        assertEquals(second, repo.queue!!.waiting().single())
        assertFalse(task.done)
    }

    @Test fun `a painted task is gone the next day and never shows for another account`() {
        val brush = repo.brush(task)!!
        repo.acknowledge(brush)
        repo.update(PhoneList("two", "phone", "[]"))
        assertTrue(repo.tasks.value.isEmpty())
        repo.update(list.copy(json = "[]"))
        assertTrue(repo.tasks.value.isEmpty())

        val queue = BrushQueue(null) { true }
        queue.add(brush, WatchTask("one", "phone", "t1", "Milk", false))
        queue.acknowledge(brush, undo = false, now = brush.at)
        queue.settle("one", emptyList(), 0, brush.at)
        assertEquals(1, queue.over("one", emptyList()).size)
        queue.settle("one", emptyList(), 0, brush.at + 24 * 3_600_000L)
        assertTrue(queue.over("one", emptyList()).isEmpty())
    }

    @Test fun `what an undo does on the phone`() {
        val brush = WatchBrush.capture("one", "t1")
        assertTrue(brush.shouldUndo(mapOf("done" to true, "lastWatchBrushAt" to brush.at), brush.at))
        assertFalse("already open", brush.shouldUndo(mapOf("done" to false), null))
        assertFalse("brushed on the phone since",
            brush.shouldUndo(mapOf("done" to true, "lastWatchBrushAt" to brush.at), brush.at + 1))
        assertFalse("brushed on the watch since",
            brush.shouldUndo(mapOf("done" to true, "lastWatchBrushAt" to brush.at + 1), brush.at))
        // The undo can get there first. The brush must then do nothing.
        val after = brush.receiptAfterUndo(mapOf("done" to false))
        assertFalse(brush.shouldRecord(mapOf("done" to false, "lastWatchBrushAt" to after)))
        assertEquals(brush.at + 9, brush.receiptAfterUndo(mapOf("lastWatchBrushAt" to brush.at + 9)))
    }

    private fun quick() = repo.addTask("pharmacy", "Pharmacy")!!

    @Test fun `a quick task shows at once and survives a restart until the phone has it`() {
        val new = quick()
        assertEquals(listOf("Milk", "Pharmacy"), open.map { it.title })
        restart()
        assertEquals(new, repo.queue!!.waitingTasks().single())
        assertEquals("phone", repo.queue!!.startSending(new))
        repo.acknowledge(new)
        assertNull("sent once", repo.queue!!.startSending(new))
        // Not twice once the phone lists it.
        repo.update(list.copy(json = """[{"id":"${new.id}","title":"Pharmacy","kind":"pharmacy"}]"""))
        assertEquals(new.id, task.id)
        // Brushed or taken away on the phone afterwards.
        repo.update(list.copy(json = "[]"))
        assertTrue(repo.tasks.value.isEmpty())
    }

    @Test fun `one quick task of a kind at a time`() {
        quick()
        assertNull(repo.addTask("pharmacy", "Pharmacy"))
        assertNotNull(repo.addTask("cafe", "Café"))
        repo.update(list.copy(json = """[{"id":"t1","title":"Bread","kind":"bakery"}]"""))
        assertNull(repo.addTask("bakery", "Bakery"))
        repo.brush(repo.tasks.value.first { it.kind == "bakery" })
        assertNotNull("a brushed one doesn't count", repo.addTask("bakery", "Bakery"))
    }

    @Test fun `a quick task can be taken off until it is on its way`() {
        val first = quick()
        assertTrue(repo.queue!!.canTakeOff(first))
        assertTrue(repo.takeOff(first))
        assertFalse(repo.queue!!.canTakeOff(first))
        assertEquals(listOf("Milk"), open.map { it.title })
        val second = quick()
        repo.queue!!.startSending(second)
        assertFalse(repo.queue!!.canTakeOff(second))
        assertFalse(repo.takeOff(second))
        assertEquals(2, open.size)
    }

    @Test fun `a quick task brushed before the phone has it waits its turn, and can come back`() {
        val new = quick()
        val brush = repo.brush(repo.tasks.value.first { it.id == new.id })!!
        assertTrue(repo.queue!!.isWaitingTask("one", new.id))
        assertEquals(listOf("Milk"), open.map { it.title })
        repo.unbrush(brush, 5_000, now = brush.at)
        assertEquals(listOf("Milk", "Pharmacy"), open.map { it.title })
    }

    @Test fun `a quick task belongs to one account and needs one`() {
        quick()
        repo.update(PhoneList("two", "phone", "[]"))
        assertTrue(repo.tasks.value.isEmpty())
        repo.update(PhoneList("", "phone", "[]"))
        assertNull(repo.addTask("cafe", "Café"))
        repo.update(null)
        assertNull(repo.addTask("cafe", "Café"))
    }

    @Test fun `a quick task that can't be saved is not shown`() {
        repo.queue = BrushQueue(null) { false }
        assertNull(repo.addTask("cafe", "Café"))
        assertEquals(1, open.size)
    }

    @Test fun `the phone reads only a well formed quick task`() {
        val new = WatchNewTask.make("one", "Farmácia", "pharmacy")
        assertEquals(new, WatchNewTask.decode(new.encode()))
        assertTrue(new.belongsTo("one"))
        assertFalse(new.belongsTo(null))
        for (bad in listOf(new.copy(id = "a/b"), new.copy(uid = "a/b"), new.copy(title = " "),
            new.copy(poi = "Pharmacy!"), new.copy(at = 0))) assertNull(WatchNewTask.decode(bad.encode()))
        assertNull(WatchNewTask.decode("nope"))
    }

    @Test fun `what an older version of the watch app saved is still sent`() {
        val brush = WatchBrush.capture("one", "t1")
        val old = org.json.JSONArray().put(org.json.JSONObject()
            .put("brush", brush.encode()).put("phone", "phone").put("ack", false)).toString()
        assertEquals(brush, BrushQueue(old) { true }.waiting().single())
    }

    @Test fun `a failed save keeps the brush instead of pretending to take it back`() {
        var works = true
        repo.queue = BrushQueue(null) { works }
        val brush = repo.brush(task)!!
        works = false
        assertFalse(repo.unbrush(brush, 5_000, now = brush.at))
        assertTrue(task.done)
    }

    @Test fun `signed out and an empty list are told apart`() {
        assertEquals("one", repo.owner.value)
        repo.update(list.copy(json = "[]"))
        assertEquals("one", repo.owner.value)
        repo.update(PhoneList("", "phone", "[]"))
        assertEquals("", repo.owner.value)
        repo.update(null)
        assertEquals("", repo.owner.value)
    }

    @Test fun `icon and nearby places are read, and a list without them still works`() {
        assertNull(task.icon)
        assertTrue(task.places.isEmpty())
        repo.update(list.copy(json =
            """[{"id":"t1","title":"Milk","icon":"supermarket","near":true,"nearAt":7,
                "places":[{"name":"Pingo Doce","distance":"40 m"},{"name":"Lidl","distance":"240 m"}]}]"""))
        assertEquals("supermarket", task.icon)
        assertEquals(listOf(WatchPlace("Pingo Doce", "40 m"), WatchPlace("Lidl", "240 m")), task.places)
        assertTrue(task.near)
        assertEquals(7L, task.nearAt)
    }
}
