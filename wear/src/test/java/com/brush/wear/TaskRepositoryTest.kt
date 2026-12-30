package com.brush.wear

import com.brush.sync.WatchBrush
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
        assertTrue(repo.tasks.value.isEmpty())
        repo.update(list.copy(json = "[]"))
        repo.update(list)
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
        assertTrue(repo.tasks.value.isEmpty())
    }

    @Test fun `list removal before reply still allows a later phone undo`() {
        val brush = repo.brush(task)!!
        repo.update(list.copy(json = "[]"))
        assertEquals(brush, repo.queue!!.waiting().single())
        assertTrue(repo.acknowledge(brush))
        restart()
        assertFalse(task.done)
    }

    private fun undone(at: Long) = list.copy(
        json = """[{"id":"t1","title":"Milk","lastWatchBrushAt":$at}]"""
    )

    @Test fun `receipt distinguishes a direct phone undo from stale open lists`() {
        val brush = repo.brush(task)!!
        assertTrue(repo.acknowledge(brush))
        repo.update(undone(brush.at - 1))
        assertTrue(repo.tasks.value.isEmpty())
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
        assertTrue(repo.tasks.value.isEmpty())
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

    @Test fun `a brush can be taken back on the watch until the time is up`() {
        val first = repo.brush(task)!!
        assertFalse(repo.unbrush(first, 5_000, now = first.at + 5_000))
        assertTrue(task.done)
        assertTrue(repo.unbrush(first, 5_000, now = first.at + 4_999))
        assertFalse(task.done)
        // Nothing is left to send, now or after a restart.
        assertTrue(repo.queue!!.waiting().isEmpty())
        restart()
        assertFalse(task.done)
        assertNotNull(repo.brush(task))
    }

    @Test fun `a brush the phone already has cannot be taken back on the watch`() {
        val brush = repo.brush(task)!!
        assertTrue(repo.acknowledge(brush))
        assertFalse(repo.unbrush(brush, 5_000, now = brush.at))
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
