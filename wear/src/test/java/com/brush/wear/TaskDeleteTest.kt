package com.brush.wear

import com.brush.sync.WatchDelete
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

/** KAN-710 — a task deleted on the watch, with the phone there or away. */
class TaskDeleteTest {
    private val repo = TaskRepository
    private val queue get() = repo.queue!!
    private var saved: String? = null
    private val now = 1_800_000_000_000L
    private val ids get() = repo.tasks.value.map { it.id }
    private val gone = WatchDelete("one", "t1")

    private fun phone(vararg ids: String, writtenAt: Long = 0) = PhoneList("one", "phone",
        ids.joinToString(",", "[", "]") { """{"id":"$it","title":"Task $it","list":[{"id":"a","text":"Milk"}]}""" }, writtenAt)

    private fun restart(list: PhoneList = phone("t1", "t2")) {
        repo.queue = BrushQueue(saved) { saved = it; true }
        repo.restoreStoredTasks { it(list) }
    }

    @Before fun setup() = restart()
    @After fun cleanup() { repo.queue = null; repo.update(null) }

    @Test fun `it leaves at once, stays away after a restart, and is told once`() {
        assertTrue(repo.delete("t1"))
        assertEquals(listOf("t2"), ids)
        restart()
        assertEquals(listOf("t2"), ids)
        assertEquals(listOf(gone), queue.waitingDeletes())
        assertEquals("phone", queue.phoneFor(gone))
        repo.acknowledge(gone, now)
        assertNull(queue.phoneFor(gone))
        // The phone's list was written before it heard, whatever its clock says.
        repo.update(phone("t1", "t2", writtenAt = now + 3_600_000))
        assertEquals(listOf("t2"), ids)
    }

    @Test fun `once the phone's own list is without it, it is forgotten here`() {
        repo.delete("t1")
        repo.acknowledge(gone, now)
        repo.update(phone("t2", writtenAt = now - 3_600_000))
        assertFalse(saved!!.contains("delete"))
        assertEquals(listOf("t2"), ids)
    }

    @Test fun `it stays when it can't be saved, is done, or isn't there`() {
        assertFalse(repo.delete("other"))
        repo.brush(repo.tasks.value.first())
        assertFalse(repo.delete("t1"))
        repo.queue = BrushQueue(null) { false }
        repo.update(phone("t1", "t2"))
        assertFalse(repo.delete("t1"))
        assertEquals(listOf("t1", "t2"), ids)
    }

    @Test fun `what was painted on it goes with it`() {
        repo.paint("t1", "a", true, now)
        repo.delete("t1")
        assertTrue(queue.waitingPaints().isEmpty())
        assertNull(repo.finished())
    }

    @Test fun `a quick task the phone never heard of just goes`() {
        val task = repo.addTask("pharmacy", "Pharmacy")!!
        assertTrue(repo.delete(task.id))
        assertTrue(queue.waitingDeletes().isEmpty())
        assertTrue(queue.waitingTasks().isEmpty())
        assertEquals(listOf("t1", "t2"), ids)
    }

    @Test fun `one already on its way is deleted after it arrives`() {
        val task = repo.addTask("pharmacy", "Pharmacy")!!
        val delete = WatchDelete("one", task.id)
        queue.startSending(task)
        // The reply can be lost, and the watch started again: the phone may still have it.
        restart()
        assertFalse(queue.canTakeOff(task))
        assertTrue(repo.delete(task.id))
        assertEquals(listOf(task), queue.waitingTasks())
        assertEquals(listOf("t1", "t2"), ids)
        assertTrue(queue.isTooEarly(delete))
        repo.acknowledge(task, now)
        assertFalse(queue.isTooEarly(delete))
        assertEquals(listOf("t1", "t2"), ids)
        repo.acknowledge(delete, now)
        assertEquals(listOf("t1", "t2"), ids)
    }

    @Test fun `a brush taken back is told first, or the phone would keep the task as brushed`() {
        val brush = repo.brush(repo.tasks.value.first())!!
        repo.acknowledge(brush, now = brush.at + 1)
        repo.unbrush(brush, undoMs = 0)
        assertTrue(repo.delete("t1"))
        assertEquals(listOf("t2"), ids)
        assertTrue(queue.isTooEarly(gone))
        repo.acknowledge(brush, undo = true, now = brush.at + 2)
        assertFalse(queue.isTooEarly(gone))
        assertEquals(listOf("t2"), ids)
    }

    @Test fun `another account keeps its own`() {
        repo.delete("t1")
        repo.update(phone("t1").copy(uid = "two"))
        assertEquals(listOf("t1"), ids)
        repo.update(phone("t1", "t2"))
        assertEquals(listOf("t2"), ids)
    }

    @Test fun `the phone deletes what is waiting, never what was brushed`() {
        assertEquals(gone, WatchDelete.decode(gone.encode()))
        assertTrue(gone.shouldDelete(mapOf("title" to "Shop", "done" to false)))
        assertFalse(gone.shouldDelete(mapOf("title" to "Shop", "done" to true)))
        assertFalse(gone.shouldDelete(mapOf("title" to "Lisbon", "kind" to "keepsake")))
        assertFalse(gone.shouldDelete(null))
        listOf(gone.copy(id = "a/b"), gone.copy(id = ""), gone.copy(id = ".."), gone.copy(uid = "o/n"))
            .forEach { assertNull(WatchDelete.decode(it.encode())) }
    }
}
