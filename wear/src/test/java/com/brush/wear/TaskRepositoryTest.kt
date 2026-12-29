package com.brush.wear

import com.brush.sync.WatchBrush
import java.util.Calendar
import java.util.TimeZone
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class TaskRepositoryTest {
    private val scope = TestScope()
    private val repo = TaskRepository
    private var saved: String? = null
    private val list = PhoneList("one", "phone", """[{"id":"t1","title":"Milk"}]""")
    private val task get() = repo.tasks.value.single()
    private fun restart() {
        repo.queue = BrushQueue(saved) { saved = it; true }
        repo.restoreStoredTasks { restore -> restore(list) }
    }

    @Before fun setup() {
        repo.scope = scope
        restart()
    }

    @After fun cleanup() {
        repo.scope = CoroutineScope(Dispatchers.Default + SupervisorJob())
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

    @Test fun `offline brush survives stale lists and a restart until the phone replies`() = scope.runTest {
        val brush = repo.brush(task)!!
        assertTrue(task.done)
        assertFalse(task.pendingSync)
        advanceTimeBy(5001)
        assertTrue(task.pendingSync)
        repo.update(list)
        assertTrue(task.done)
        repo.update(null)
        restart()
        assertTrue(task.done && task.pendingSync)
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

    @Test fun `brush during stored read cannot be overwritten or sent twice`() = scope.runTest {
        val before = task
        repo.restoreStoredTasks { restore ->
            repo.brush(before)
            restore(list)
        }
        assertNull(repo.brush(before))
        assertTrue(task.done)
        assertTrue(repo.acknowledge(repo.queue!!.waiting().single()))
        advanceTimeBy(5001)
        assertTrue(repo.tasks.value.isEmpty())
    }

    @Test fun `list removal before reply still allows a later phone undo`() = scope.runTest {
        val brush = repo.brush(task)!!
        repo.update(list.copy(json = "[]"))
        assertEquals(brush, repo.queue!!.waiting().single())
        assertTrue(repo.acknowledge(brush))
        restart()
        assertFalse(task.done)
    }

    @Test fun `failed save leaves the task available`() {
        repo.queue = BrushQueue(null) { false }
        assertNull(repo.brush(task))
        assertFalse(task.done)
    }

    @Test fun `a pending brush and its reply cannot affect the next account`() = scope.runTest {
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
        assertFalse(brush.shouldApply(null))
        assertFalse(brush.shouldApply(mapOf("kind" to "keepsake")))
        assertFalse(brush.shouldApply(mapOf("done" to true)))
        assertFalse(brush.shouldApply(mapOf("done" to false, "lastWatchBrushAt" to brush.at)))
        assertTrue(brush.shouldApply(mapOf("done" to false)))
    }
}
