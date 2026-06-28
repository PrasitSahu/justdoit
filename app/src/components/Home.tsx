import React, { useState, useMemo, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import {
  Search,
  Plus,
  Tag,
  LogOut,
  Sun,
  Moon,
  Trash2,
  Edit3,
  Calendar,
  AlertCircle,
  X,
  Send,
  Sparkles,
  User,
  Circle,
  CheckCircle2,
  Flag,
  Palette,
  ChevronDown,
} from "lucide-react";
import {
  getGuestTodos,
  saveGuestTodos,
  getGuestTags,
  saveGuestTags,
} from "../utils/db";
import { apiRequest } from "../utils/api";
import type { ApiTodo, ApiTag } from "../utils/api";

const intToHex = (colorInt: number): string => {
  return "#" + colorInt.toString(16).padStart(6, "0");
};

const hexToInt = (hexColor: string): number => {
  return parseInt(hexColor.replace("#", ""), 16);
};

export interface Todo {
  id: string;
  text: string;
  is_completed: boolean;
  priority: "high" | "medium" | "low";
  due_time: string;
  tag: string;
  user_id?: string;
  created_at?: string;
}

export interface CustomTag {
  id?: string;
  label: string;
  color: string; // Hex code
}

interface HomeProps {
  user: { email: string; name: string; isGuest?: boolean };
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
}

const PRESET_COLORS = [
  "#4f46e5", // Indigo/Blue
  "#ec4899", // Pink/Red
  "#f59e0b", // Amber/Yellow
  "#10b981", // Emerald/Green
  "#06b6d4", // Cyan/Light Blue
  "#8b5cf6", // Violet/Purple
  "#db2777", // Hot Pink
  "#14b8a6", // Teal
  "#f97316", // Orange
  "#64748b", // Slate
];

const INITIAL_TAGS: CustomTag[] = [
  { label: "Work", color: "#3b82f6" }, // Blue
  { label: "Personal", color: "#eab308" }, // Yellow
  { label: "Learning", color: "#ef4444" }, // Red
];

const INITIAL_TODOS = (): Todo[] => [
  {
    id: "1",
    text: "Draft design guidelines for Swiss layout",
    priority: "high",
    tag: "Work",
    due_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0], // 2 days from now
    is_completed: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "2",
    text: "Prepare slide deck for client presentation",
    priority: "medium",
    tag: "Work",
    due_time: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
    is_completed: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "3",
    text: "Go for a 5km evening jog",
    priority: "low",
    tag: "Personal",
    due_time: new Date().toISOString().split("T")[0], // today
    is_completed: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "4",
    text: "Read 2 chapters of Designing Systems",
    priority: "medium",
    tag: "Learning",
    due_time: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
    is_completed: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "5",
    text: "Review team pull requests",
    priority: "high",
    tag: "Work",
    due_time: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0], // yesterday (overdue!)
    is_completed: false,
    created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "6",
    text: "Call mom to catch up",
    priority: "low",
    tag: "Personal",
    due_time: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
    is_completed: true,
    created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

export const Home: React.FC<HomeProps> = ({
  user,
  onLogout,
  darkMode,
  setDarkMode,
}) => {
  // --- STATE ---
  let [todos, setTodos] = useState<Todo[]>(() => {
    if (user.isGuest) return []; // Load from IndexedDB on mount
    const saved = localStorage.getItem("todos");
    if (saved) return JSON.parse(saved);
    return INITIAL_TODOS();
  });

  const [tags, setTags] = useState<CustomTag[]>(() => {
    if (user.isGuest) return []; // Load from IndexedDB on mount
    const saved = localStorage.getItem("tags");
    if (saved) return JSON.parse(saved);
    return INITIAL_TAGS;
  });

  // Filters and search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "completed"
  >("all");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>("All");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false);
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  // Add Task Modal fields
  const [newTaskText, setNewTaskText] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<
    "high" | "medium" | "low"
  >("medium");
  const [newTaskTag, setNewTaskTag] = useState("Work");
  const [newTaskDueDate, setNewTaskDueDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });

  // Tag Manager Modal fields
  const [newTagLabel, setNewTagLabel] = useState("");
  const [newTagColor, setNewTagColor] = useState("#4f46e5");
  const [tagRenameLabel, setTagRenameLabel] = useState<string | null>(null);
  const [tagRenameValue, setTagRenameValue] = useState("");

  // AI Chatbot State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    { sender: "user" | "bot"; text: string; time: string }[]
  >([
    {
      sender: "bot",
      text: `Hello ${user.name}! I am your Swiss productivity assistant. How can I help you organize your tasks today?`,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isMoreTagsOpen, setIsMoreTagsOpen] = useState(false);

  const [isGuestDataLoaded, setIsGuestDataLoaded] = useState(false);

  // Load IndexedDB data for guests or API data for users on mount
  useEffect(() => {
    if (user.isGuest) {
      Promise.all([getGuestTodos(), getGuestTags()])
        .then(([savedTodos, savedTags]) => {
          if (savedTodos && savedTodos.length > 0) {
            setTodos(savedTodos);
          } else {
            const defaults = INITIAL_TODOS();
            setTodos(defaults);
            saveGuestTodos(defaults);
          }

          if (savedTags && savedTags.length > 0) {
            setTags(savedTags);
          } else {
            const defaults = INITIAL_TAGS;
            setTags(defaults);
            saveGuestTags(defaults);
          }

          setIsGuestDataLoaded(true);
        })
        .catch((err) => {
          console.error("Error loading guest data:", err);
          setTodos(INITIAL_TODOS());
          setTags(INITIAL_TAGS);
          setIsGuestDataLoaded(true);
        });
    } else {
      // For authenticated users, load from API
      Promise.all([
        apiRequest<ApiTag[]>("/v1/tags"),
        apiRequest<ApiTodo[]>("/v1/todos"),
      ])
        .then(([apiTags, apiTodos]) => {
          const mappedTags = apiTags.map((t) => ({
            id: t.id,
            label: t.label,
            color: intToHex(t.color),
          }));
          setTags(mappedTags);

          const mappedTodos = apiTodos.map((todo) => {
            const tagObj = mappedTags.find((tg) => tg.id === todo.tag_id);
            return {
              id: todo.id,
              text: todo.text,
              is_completed: todo.is_completed,
              priority:
                (todo.priority as "high" | "medium" | "low") || "medium",
              due_time: todo.due_time ? todo.due_time.split("T")[0] : "",
              tag: tagObj ? tagObj.label : "",
              created_at: todo.created_at,
            };
          });
          setTodos(mappedTodos);
          setIsGuestDataLoaded(true);
        })
        .catch((err) => {
          console.error("Error loading API data:", err);
        });
    }
  }, [user.isGuest]);

  // sorting todos
  todos = todos.sort(
    (a: Todo, b: Todo) =>
      new Date(a.due_time).getTime() - new Date(b.due_time).getTime(),
  );

  // Persistence
  useEffect(() => {
    if (!isGuestDataLoaded) return;

    if (user.isGuest) {
      saveGuestTodos(todos).catch((err) =>
        console.error("Error saving guest todos:", err),
      );
    } else {
      localStorage.setItem("todos", JSON.stringify(todos));
    }
  }, [todos, user.isGuest, isGuestDataLoaded]);

  useEffect(() => {
    if (!isGuestDataLoaded) return;

    if (user.isGuest) {
      saveGuestTags(tags).catch((err) =>
        console.error("Error saving guest tags:", err),
      );
    } else {
      localStorage.setItem("tags", JSON.stringify(tags));
    }
  }, [tags, user.isGuest, isGuestDataLoaded]);

  // --- DERIVED STATE / CALCULATIONS ---
  const completionPercentage = useMemo(() => {
    if (todos.length === 0) return 0;
    const completedCount = todos.filter((t) => t.is_completed).length;
    return Math.round((completedCount / todos.length) * 100);
  }, [todos]);

  // Overdue check helper
  const isOverdue = (todo: Todo) => {
    if (todo.is_completed) return false;
    const today = new Date().toISOString().split("T")[0];
    return todo.due_time < today;
  };

  // Get color for a tag label
  const getTagColor = (label: string) => {
    const matched = tags.find(
      (t) => t.label.toLowerCase() === label.toLowerCase(),
    );
    return matched ? matched.color : "#6b7280";
  };

  // Tag task count map
  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    tags.forEach((t) => {
      counts[t.label] = todos.filter(
        (todo) => todo.tag.toLowerCase() === t.label.toLowerCase(),
      ).length;
    });
    return counts;
  }, [todos, tags]);

  // Filtered & Searched Todos
  const filteredTodos = useMemo(() => {
    return todos.filter((todo) => {
      const matchesSearch = todo.text
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && !todo.is_completed) ||
        (statusFilter === "completed" && todo.is_completed);

      const matchesTag =
        selectedTagFilter === "All" ||
        todo.tag.toLowerCase() === selectedTagFilter.toLowerCase();

      return matchesSearch && matchesStatus && matchesTag;
    });
  }, [todos, searchQuery, statusFilter, selectedTagFilter]);

  // --- ACTIONS ---

  // Todo operations
  const handleToggleComplete = async (id: string) => {
    const todo = todos.find((t) => t.id === id);
    if (!todo) return;

    const newCompleted = !todo.is_completed;

    if (!user.isGuest) {
      try {
        const tagObj = tags.find(
          (tg) => tg.label.toLowerCase() === todo.tag.toLowerCase(),
        );
        const tagId = tagObj ? tagObj.id : "";

        await apiRequest(`/v1/todos/${id}`, {
          method: "PUT",
          body: JSON.stringify({
            text: todo.text,
            is_completed: newCompleted,
            priority: todo.priority,
            due_time: todo.due_time
              ? new Date(todo.due_time).toISOString()
              : "",
            tag_id: tagId,
          }),
        });
      } catch (err: any) {
        alert(err.message || "Failed to update task.");
        return;
      }
    }

    setTodos((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return { ...t, is_completed: newCompleted };
        }
        return t;
      }),
    );
  };

  const handleStartEdit = (todo: Todo) => {
    setEditingTodoId(todo.id);
    setEditingText(todo.text);
  };

  const handleSaveEdit = async (id: string) => {
    if (editingText.trim() === "") return;
    if (editingText.trim().length > 255) {
      alert("Task text must not exceed 255 characters.");
      return;
    }

    const todo = todos.find((t) => t.id === id);
    if (!todo) return;

    if (!user.isGuest) {
      try {
        const tagObj = tags.find(
          (tg) => tg.label.toLowerCase() === todo.tag.toLowerCase(),
        );
        const tagId = tagObj ? tagObj.id : "";

        await apiRequest(`/v1/todos/${id}`, {
          method: "PUT",
          body: JSON.stringify({
            text: editingText.trim(),
            is_completed: todo.is_completed,
            priority: todo.priority,
            due_time: todo.due_time
              ? new Date(todo.due_time).toISOString()
              : "",
            tag_id: tagId,
          }),
        });
      } catch (err: any) {
        alert(err.message || "Failed to update task.");
        return;
      }
    }

    setTodos((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return { ...t, text: editingText.trim() };
        }
        return t;
      }),
    );
    setEditingTodoId(null);
  };

  const handleDeleteTodo = async (id: string) => {
    if (!user.isGuest) {
      try {
        await apiRequest(`/v1/todos/${id}`, {
          method: "DELETE",
        });
      } catch (err: any) {
        alert(err.message || "Failed to delete task.");
        return;
      }
    }
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const handleChangePriority = async (
    id: string,
    newPriority: "high" | "medium" | "low",
  ) => {
    const todo = todos.find((t) => t.id === id);
    if (!todo) return;

    if (!user.isGuest) {
      try {
        const tagObj = tags.find(
          (tg) => tg.label.toLowerCase() === todo.tag.toLowerCase(),
        );
        const tagId = tagObj ? tagObj.id : "";

        await apiRequest(`/v1/todos/${id}`, {
          method: "PUT",
          body: JSON.stringify({
            text: todo.text,
            is_completed: todo.is_completed,
            priority: newPriority,
            due_time: todo.due_time
              ? new Date(todo.due_time).toISOString()
              : "",
            tag_id: tagId,
          }),
        });
      } catch (err: any) {
        alert(err.message || "Failed to update task priority.");
        return;
      }
    }

    setTodos((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return { ...t, priority: newPriority };
        }
        return t;
      }),
    );
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;

    if (newTaskText.trim().length > 255) {
      alert("Task text must not exceed 255 characters.");
      return;
    }

    if (todos.length >= 200) {
      alert("Maximum limit of 200 tasks reached.");
      return;
    }

    let createdTodoId = uuidv4();
    if (!user.isGuest) {
      try {
        const tagObj = tags.find(
          (tg) => tg.label.toLowerCase() === newTaskTag.toLowerCase(),
        );
        const tagId = tagObj ? tagObj.id : "";

        const res = await apiRequest<{ id: string }>("/v1/todos", {
          method: "POST",
          body: JSON.stringify({
            text: newTaskText.trim(),
            priority: newTaskPriority,
            due_time: newTaskDueDate
              ? new Date(newTaskDueDate).toISOString()
              : "",
            tag_id: tagId,
          }),
        });
        createdTodoId = res.id;
      } catch (err: any) {
        alert(err.message || "Failed to create task.");
        return;
      }
    }

    const newTodo: Todo = {
      id: createdTodoId,
      text: newTaskText.trim(),
      priority: newTaskPriority,
      tag: newTaskTag,
      due_time: newTaskDueDate,
      is_completed: false,
      created_at: new Date().toISOString(),
    };

    setTodos((prev) => [newTodo, ...prev]);
    setIsAddModalOpen(false);
    setNewTaskText("");
    setNewTaskPriority("medium");
    setNewTaskDueDate(new Date().toISOString().split("T")[0]);
  };

  // Helper uuid generator
  const uuidv4 = () => {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
      /[xy]/g,
      function (c) {
        const r = (Math.random() * 16) | 0,
          v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      },
    );
  };

  // Tag operations
  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = newTagLabel.trim();
    if (!cleanLabel) return;

    if (cleanLabel.length > 30) {
      alert("Tag name must not exceed 30 characters.");
      return;
    }

    if (tags.length >= 50) {
      alert("Maximum limit of 50 tags reached.");
      return;
    }

    // Check duplication
    if (tags.some((t) => t.label.toLowerCase() === cleanLabel.toLowerCase())) {
      alert("Tag already exists.");
      return;
    }

    let tagId: string | undefined;
    if (!user.isGuest) {
      try {
        const res = await apiRequest<ApiTag>("/v1/tags", {
          method: "POST",
          body: JSON.stringify({
            label: cleanLabel,
            color: hexToInt(newTagColor),
          }),
        });
        tagId = res.id;
      } catch (err: any) {
        alert(err.message || "Failed to create tag.");
        return;
      }
    }

    setTags((prev) => [
      ...prev,
      { id: tagId, label: cleanLabel, color: newTagColor },
    ]);
    setNewTagLabel("");
  };

  const handleRecolorTag = async (label: string, newColor: string) => {
    const tagObj = tags.find((t) => t.label === label);
    if (!tagObj) return;

    if (!user.isGuest && tagObj.id) {
      try {
        await apiRequest(`/v1/tags/${tagObj.id}`, {
          method: "PUT",
          body: JSON.stringify({
            label: tagObj.label,
            color: hexToInt(newColor),
          }),
        });
      } catch (err: any) {
        alert(err.message || "Failed to recolor tag.");
        return;
      }
    }

    setTags((prev) =>
      prev.map((t) => (t.label === label ? { ...t, color: newColor } : t)),
    );
  };

  const handleRenameTag = async (oldLabel: string) => {
    const cleanRename = tagRenameValue.trim();
    if (!cleanRename || cleanRename.toLowerCase() === oldLabel.toLowerCase()) {
      setTagRenameLabel(null);
      return;
    }

    if (cleanRename.length > 30) {
      alert("Tag name must not exceed 30 characters.");
      return;
    }

    const tagObj = tags.find((t) => t.label === oldLabel);
    if (!tagObj) return;

    if (!user.isGuest && tagObj.id) {
      try {
        await apiRequest(`/v1/tags/${tagObj.id}`, {
          method: "PUT",
          body: JSON.stringify({
            label: cleanRename,
            color: hexToInt(tagObj.color),
          }),
        });
      } catch (err: any) {
        alert(err.message || "Failed to rename tag.");
        return;
      }
    }

    // Rename tag list
    setTags((prev) =>
      prev.map((t) => {
        if (t.label === oldLabel) {
          return { ...t, label: cleanRename };
        }
        return t;
      }),
    );

    // Update tags on todos
    setTodos((prev) =>
      prev.map((todo) => {
        if (todo.tag.toLowerCase() === oldLabel.toLowerCase()) {
          return { ...todo, tag: cleanRename };
        }
        return todo;
      }),
    );

    if (selectedTagFilter === oldLabel) {
      setSelectedTagFilter(cleanRename);
    }

    setTagRenameLabel(null);
  };

  const handleDeleteTag = async (label: string) => {
    if (
      !window.confirm(
        `Are you sure you want to delete the tag "${label}"? Associated tasks will be set to untagged.`,
      )
    )
      return;

    const tagObj = tags.find((t) => t.label === label);
    if (!tagObj) return;

    if (!user.isGuest && tagObj.id) {
      try {
        await apiRequest(`/v1/tags/${tagObj.id}`, {
          method: "DELETE",
        });
      } catch (err: any) {
        alert(err.message || "Failed to delete tag.");
        return;
      }
    }

    // Delete tag
    setTags((prev) => prev.filter((t) => t.label !== label));

    // Update todos using this tag to empty/untagged
    setTodos((prev) =>
      prev.map((todo) => {
        if (todo.tag.toLowerCase() === label.toLowerCase()) {
          return { ...todo, tag: "" };
        }
        return todo;
      }),
    );

    if (selectedTagFilter === label) {
      setSelectedTagFilter("All");
    }
  };

  // --- AI CHATBOT SYSTEM ---
  const handleSendChatMessage = (text: string) => {
    if (!text.trim()) return;

    const userMsg = {
      sender: "user" as const,
      text: text,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setIsTyping(true);

    // Simulate bot response after 1.5 seconds
    setTimeout(() => {
      let botResponseText = "";
      const lower = text.toLowerCase();

      if (lower.includes("prioritize") || lower.includes("important")) {
        const highPriority = todos.filter(
          (t) => t.priority === "high" && !t.is_completed,
        );
        if (highPriority.length > 0) {
          botResponseText = `You have ${highPriority.length} active High priority task(s) to focus on. First: "${highPriority[0].text}".`;
        } else {
          botResponseText =
            "You don't have any pending High priority tasks. Nice job! Would you like to elevate a Medium task?";
        }
      } else if (lower.includes("overdue") || lower.includes("late")) {
        const overdueTasks = todos.filter(isOverdue);
        if (overdueTasks.length > 0) {
          botResponseText = `Warning: You have ${overdueTasks.length} overdue task(s). The oldest is "${overdueTasks[0].text}" which was due on ${overdueTasks[0].due_time}.`;
        } else {
          botResponseText =
            "Fantastic! You have 0 overdue tasks. Keep keeping up with your due dates!";
        }
      } else if (lower.includes("tag") || lower.includes("category")) {
        botResponseText = `You currently have ${tags.length} active tags. The most popular tag is "${
          tags.reduce((a, b) =>
            (tagCounts[a.label] || 0) > (tagCounts[b.label] || 0) ? a : b,
          ).label
        }". You can manage them in the Tags Manager.`;
      } else if (lower.includes("completed") || lower.includes("progress")) {
        botResponseText = `Your overall workspace completion rate is currently at ${completionPercentage}%. You have completed ${
          todos.filter((t) => t.is_completed).length
        } out of ${todos.length} total tasks.`;
      } else if (lower.includes("suggest") || lower.includes("new task")) {
        botResponseText =
          "How about adding: 'Draft Swiss minimalist UI component guidelines' under Work, due tomorrow? It fits your current design aesthetic.";
      } else {
        botResponseText =
          "I understand. I am analyzing your workspace. Focus on finishing your overdue items first to keep your dashboard clean!";
      }

      setChatMessages((prev) => [
        ...prev,
        {
          sender: "bot" as const,
          text: botResponseText,
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
      setIsTyping(false);
    }, 1200);
  };

  // Format YYYY-MM-DD to MMM DD (e.g. Jun 27)
  const formatDueDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr + "T00:00:00");
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const completedCount = useMemo(
    () => todos.filter((t) => t.is_completed).length,
    [todos],
  );
  const activeCount = useMemo(() => todos.length - completedCount, [todos]);

  if (user.isGuest && !isGuestDataLoaded) {
    return (
      <div className="h-screen bg-[#f5f5f7] dark:bg-[#0c0c0e] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-4 border-neutral-200 dark:border-neutral-800 border-t-[#4f46e5] dark:border-t-[#818cf8] animate-spin" />
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 font-sans">
            Loading Guest Workspace...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#f5f5f7] dark:bg-[#0c0c0e] text-[#1c1c1e] dark:text-neutral-100 flex flex-col transition duration-300 font-sans overflow-hidden">
      <Helmet>
        <title>Dashboard | JustDoIt</title>
        <meta name="description" content="Manage your Swiss-designed tasks, select priorities, filter with custom tag pills, and keep your tasks synced with the workspace dashboard." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {/* HEADER SECTION */}
      <header className="flex-shrink-0 bg-white/80 dark:bg-[#0c0c0e]/80 backdrop-blur-md border-b border-[#e5e5e7] dark:border-[#27272a] px-6 py-4 flex items-center justify-between h-[68px] z-40">
        <div className="flex items-center gap-6">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#4f46e5] dark:bg-[#818cf8] flex items-center justify-center text-white shadow-md">
              <CheckCircle2 className="h-4 w-4 stroke-[3]" />
            </div>
            <h2 className="text-lg font-bold tracking-tight text-[#1c1c1e] dark:text-neutral-100 font-sans m-0">
              JustDoIt
            </h2>
          </div>
        </div>

        {/* Workspace Completion Progress Capsule */}
        <div className="hidden md:flex items-center gap-3 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/50 dark:border-neutral-800/80 px-4 py-1.5 rounded-full text-xs font-mono text-neutral-600 dark:text-neutral-300">
          <div className="w-12 h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#4f46e5] dark:bg-[#818cf8] transition-all duration-500"
              style={{ width: `${completionPercentage}%` }}
            ></div>
          </div>
          <span className="font-bold">{completionPercentage}% done</span>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-3">
          {/* Tags Manager button */}
          <button
            onClick={() => setIsTagManagerOpen(true)}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 border border-[#e5e5e7] dark:border-[#27272a] bg-white dark:bg-[#16161a] rounded-xl hover:border-neutral-400 dark:hover:border-neutral-600 transition cursor-pointer text-neutral-600 dark:text-neutral-300"
          >
            <Tag className="h-3.5 w-3.5 text-neutral-400" />
            <span>Tags</span>
          </button>

          {/* AI toggle button */}
          <button
            onClick={() => setIsChatOpen(!isChatOpen)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 border transition cursor-pointer rounded-xl ${
              isChatOpen
                ? "bg-[#4f46e5] text-white border-[#4f46e5] dark:bg-[#818cf8] dark:border-[#818cf8] dark:text-neutral-950"
                : "border-[#e5e5e7] dark:border-[#27272a] bg-white dark:bg-[#16161a] text-neutral-600 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-600"
            }`}
          >
            <Sparkles
              className={`h-3.5 w-3.5 ${isChatOpen ? "text-white dark:text-neutral-950" : "text-neutral-400"}`}
            />
            <span>AI</span>
          </button>

          {/* Theme Toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-1.5 border border-[#e5e5e7] dark:border-[#27272a] bg-white dark:bg-[#16161a] hover:border-neutral-400 dark:hover:border-neutral-600 rounded-xl transition cursor-pointer"
            title="Toggle theme"
          >
            {darkMode ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#4f46e5]" />
            )}
          </button>

          {/* User Profile dropdown */}
          <div className="flex items-center gap-3 pl-3 pr-2 py-1.5 border border-[#e5e5e7] dark:border-[#27272a] bg-white dark:bg-[#16161a] rounded-xl text-xs">
            <div className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
              <User className="h-3.5 w-3.5 text-neutral-400" />
              <span className="font-semibold">{user.name}</span>
            </div>
            <div className="h-3 w-px bg-[#e5e5e7] dark:bg-[#27272a]"></div>
            <button
              onClick={onLogout}
              className="text-neutral-400 hover:text-red-500 dark:hover:text-red-400 transition cursor-pointer"
              title="Logout"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* WORKSPACE CONTENT BODY */}
      <div className="flex-grow flex flex-row overflow-hidden relative">
        {/* TODO LIST COLUMN */}
        <main className="flex-grow overflow-y-auto px-6 py-8">
          <div className="max-w-3xl mx-auto w-full space-y-6">
            {/* TASK HEADER: Title, Count, New Task Button */}
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 font-sans">
                  My Tasks
                </h1>
                <span className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
                  {activeCount} remaining · {completedCount} completed
                </span>
              </div>

              <button
                onClick={() => setIsAddModalOpen(true)}
                className="py-2.5 px-4 bg-[#4f46e5] dark:bg-[#818cf8] text-white dark:text-neutral-950 hover:bg-[#4338ca] dark:hover:bg-[#9fa8f9] rounded-xl text-sm font-semibold transition flex items-center gap-2 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                New Task
              </button>
            </div>

            {/* SEARCH & STATUS FILTERS ROW */}
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
              {/* Search Input */}
              <div className="relative flex-grow">
                <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search tasks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-xl text-sm focus:outline-none focus:border-neutral-400 dark:focus:border-neutral-600 text-[#1c1c1e] dark:text-neutral-200"
                />
              </div>

              {/* Status tabs */}
              <div className="flex bg-neutral-100 dark:bg-neutral-900 p-0.5 rounded-xl border border-neutral-200/50 dark:border-neutral-800/50 self-start md:self-auto flex-shrink-0">
                <button
                  onClick={() => setStatusFilter("all")}
                  className={`py-1.5 px-3.5 text-xs font-semibold tracking-tight rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    statusFilter === "all"
                      ? "bg-white dark:bg-[#16161a] text-[#1c1c1e] dark:text-neutral-100 border border-neutral-200/30 dark:border-neutral-800/80 shadow-sm"
                      : "text-neutral-500 hover:text-neutral-950 dark:hover:text-neutral-200"
                  }`}
                >
                  <span>All</span>
                  <span className="text-[10px] font-mono opacity-65 bg-neutral-200 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md">
                    {todos.length}
                  </span>
                </button>
                <button
                  onClick={() => setStatusFilter("active")}
                  className={`py-1.5 px-3.5 text-xs font-semibold tracking-tight rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    statusFilter === "active"
                      ? "bg-white dark:bg-[#16161a] text-[#1c1c1e] dark:text-neutral-100 border border-neutral-200/30 dark:border-neutral-800/80 shadow-sm"
                      : "text-neutral-500 hover:text-neutral-950 dark:hover:text-neutral-200"
                  }`}
                >
                  <span>Active</span>
                  <span className="text-[10px] font-mono opacity-65 bg-neutral-200 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md">
                    {activeCount}
                  </span>
                </button>
                <button
                  onClick={() => setStatusFilter("completed")}
                  className={`py-1.5 px-3.5 text-xs font-semibold tracking-tight rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    statusFilter === "completed"
                      ? "bg-white dark:bg-[#16161a] text-[#1c1c1e] dark:text-neutral-100 border border-neutral-200/30 dark:border-neutral-800/80 shadow-sm"
                      : "text-neutral-500 hover:text-neutral-950 dark:hover:text-neutral-200"
                  }`}
                >
                  <span>Completed</span>
                  <span className="text-[10px] font-mono opacity-65 bg-neutral-200 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md">
                    {completedCount}
                  </span>
                </button>
              </div>
            </div>

            {/* TAG FILTER CHIPS ROW */}
            <div className="flex flex-wrap items-center gap-2 py-1.5 select-none overflow-visible">
              <span className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 mr-2 flex-shrink-0 font-sans">
                # Filter by tag
              </span>

              {/* All Chip */}
              <button
                onClick={() => setSelectedTagFilter("All")}
                className={`py-1 px-3.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  selectedTagFilter === "All"
                    ? "bg-black text-white dark:bg-white dark:text-black border-black dark:border-white shadow-sm"
                    : "bg-neutral-50 dark:bg-neutral-900 border-[#e5e5e7] dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400"
                }`}
              >
                All
              </button>

              {/* Configured Tag Chips (Top 3) */}
              {tags.slice(0, 3).map((t) => (
                <button
                  key={t.label}
                  onClick={() => setSelectedTagFilter(t.label)}
                  className="py-1 px-3.5 rounded-full text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                  style={{
                    backgroundColor:
                      selectedTagFilter === t.label ? t.color : `${t.color}15`,
                    borderColor:
                      selectedTagFilter === t.label ? t.color : `${t.color}35`,
                    color: selectedTagFilter === t.label ? "#ffffff" : t.color,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        selectedTagFilter === t.label ? "#ffffff" : t.color,
                    }}
                  ></span>
                  {t.label}
                  <span className="text-[10px] font-mono ml-0.5 opacity-75">
                    {tagCounts[t.label] || 0}
                  </span>
                </button>
              ))}

              {/* More Tags Dropdown */}
              {tags.length > 3 &&
                (() => {
                  const dropdownTags = tags.slice(3);
                  const isDropdownTagSelected = dropdownTags.some(
                    (t) => t.label === selectedTagFilter,
                  );
                  const selectedDropdownTag = dropdownTags.find(
                    (t) => t.label === selectedTagFilter,
                  );

                  return (
                    <div className="relative flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsMoreTagsOpen(!isMoreTagsOpen)}
                        className={`py-1 px-3.5 rounded-full text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                          isDropdownTagSelected
                            ? ""
                            : "bg-neutral-50 dark:bg-neutral-900 border-[#e5e5e7] dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400"
                        }`}
                        style={
                          isDropdownTagSelected && selectedDropdownTag
                            ? {
                                backgroundColor: selectedDropdownTag.color,
                                borderColor: selectedDropdownTag.color,
                                color: "#ffffff",
                              }
                            : undefined
                        }
                      >
                        <span>
                          {isDropdownTagSelected && selectedDropdownTag
                            ? `# ${selectedDropdownTag.label}`
                            : "More"}
                        </span>
                        <ChevronDown
                          className={`h-3 w-3 opacity-60 transition-transform duration-200 ${isMoreTagsOpen ? "rotate-180" : ""}`}
                        />
                      </button>

                      {isMoreTagsOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setIsMoreTagsOpen(false)}
                          />
                          <div className="absolute left-0 mt-1.5 z-20 w-44 bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-xl shadow-lg py-1.5 overflow-hidden">
                            {dropdownTags.map((t) => {
                              const isSelected = selectedTagFilter === t.label;
                              return (
                                <button
                                  key={t.label}
                                  onClick={() => {
                                    setSelectedTagFilter(t.label);
                                    setIsMoreTagsOpen(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-2 text-xs font-semibold transition flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-900/60 ${
                                    isSelected
                                      ? "text-[#4f46e5] dark:text-[#818cf8] bg-[#4f46e5]/5 dark:bg-[#818cf8]/5"
                                      : "text-neutral-700 dark:text-neutral-300"
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className="w-2 h-2 rounded-full flex-shrink-0"
                                      style={{ backgroundColor: t.color }}
                                    />
                                    <span className="truncate">{t.label}</span>
                                  </div>
                                  <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500 ml-2">
                                    {tagCounts[t.label] || 0}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
            </div>

            {/* TODO LIST GRID */}
            {filteredTodos.length === 0 ? (
              <div className="text-center py-20 bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl p-8">
                <AlertCircle className="h-8 w-8 text-neutral-400 mx-auto mb-3" />
                <h3 className="text-md font-bold text-neutral-800 dark:text-neutral-200">
                  No tasks found
                </h3>
                <p className="text-xs font-mono mt-1 text-neutral-500">
                  Try modifying your filters or search query.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredTodos.map((todo) => {
                  const isOver = isOverdue(todo);
                  return (
                    <div
                      key={todo.id}
                      className="relative bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl overflow-hidden hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-200 flex flex-row items-center justify-between p-5 pl-7 group"
                    >
                      {/* Priority Stripe */}
                      <div
                        className={`absolute left-0 top-0 bottom-0 w-2.5 ${
                          todo.priority === "high"
                            ? "bg-red-500"
                            : todo.priority === "medium"
                              ? "bg-amber-500"
                              : "bg-neutral-300 dark:bg-neutral-700"
                        }`}
                      ></div>

                      {/* Todo Info & Actions */}
                      <div className="flex items-center gap-4 flex-grow mr-4">
                        {/* Checkbox toggle */}
                        <button
                          onClick={() => handleToggleComplete(todo.id)}
                          className="text-neutral-400 hover:text-[#4f46e5] dark:hover:text-[#818cf8] transition cursor-pointer flex-shrink-0"
                        >
                          {todo.is_completed ? (
                            <CheckCircle2 className="h-5 w-5 text-[#4f46e5] dark:text-[#818cf8]" />
                          ) : (
                            <Circle className="h-5 w-5 text-neutral-300 dark:text-neutral-700" />
                          )}
                        </button>

                        {/* Text Input / Span */}
                        <div className="flex-grow min-w-0">
                          {editingTodoId === todo.id ? (
                            <input
                              type="text"
                              value={editingText}
                              maxLength={255}
                              onChange={(e) => setEditingText(e.target.value)}
                              onBlur={() => handleSaveEdit(todo.id)}
                              onKeyDown={(e) =>
                                e.key === "Enter" && handleSaveEdit(todo.id)
                              }
                              autoFocus
                              className="w-full bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 px-2 py-1 rounded text-sm text-[#1c1c1e] dark:text-neutral-200"
                            />
                          ) : (
                            <span
                              onDoubleClick={() => handleStartEdit(todo)}
                              className={`text-sm md:text-base font-sans font-medium line-clamp-2 leading-tight ${
                                todo.is_completed
                                  ? "line-through text-neutral-400 dark:text-neutral-500"
                                  : "text-neutral-800 dark:text-neutral-100"
                              }`}
                            >
                              {todo.text}
                            </span>
                          )}

                          {/* Meta Row: Date, Overdue label, Tag */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2 text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                            {/* Due Date */}
                            <span
                              className={`flex items-center gap-1 ${isOver ? "text-red-500 font-semibold" : ""}`}
                            >
                              <Calendar className="h-3 w-3 opacity-60" />
                              {isOver && (
                                <span className="mr-0.5 font-bold text-red-500">
                                  OVERDUE •
                                </span>
                              )}
                              {formatDueDate(todo.due_time)}
                            </span>

                            {/* Tag Badge */}
                            {todo.tag && (
                              <span
                                className="px-2.5 py-0.5 rounded-full text-[9px] font-semibold flex items-center gap-0.5"
                                style={{
                                  backgroundColor: `${getTagColor(todo.tag)}15`,
                                  color: getTagColor(todo.tag),
                                }}
                              >
                                <span className="opacity-60">#</span>
                                {todo.tag}
                              </span>
                            )}

                            {/* Priority Flag Badge */}
                            <span
                              className="px-2.5 py-0.5 rounded-full text-[9px] font-semibold flex items-center gap-1 uppercase tracking-wider"
                              style={{
                                backgroundColor:
                                  todo.priority === "high"
                                    ? "#ef444415"
                                    : todo.priority === "medium"
                                      ? "#f59e0b15"
                                      : "#6b728015",
                                color:
                                  todo.priority === "high"
                                    ? "#ef4444"
                                    : todo.priority === "medium"
                                      ? "#f59e0b"
                                      : "#6b7280",
                              }}
                            >
                              <Flag className="h-3 w-3 stroke-[2.5]" />
                              {todo.priority}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Todo controls: Priority Change dropdown, Inline Edit trigger, Delete */}
                      <div className="flex items-center gap-2">
                        {/* Priority Dropdown */}
                        <select
                          value={todo.priority}
                          onChange={(e) =>
                            handleChangePriority(
                              todo.id,
                              e.target.value as "high" | "medium" | "low",
                            )
                          }
                          className="text-[10px] font-mono tracking-wider uppercase bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-2 py-1 rounded-md text-neutral-600 dark:text-neutral-300 focus:outline-none"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>

                        {/* Edit click */}
                        <button
                          onClick={() => handleStartEdit(todo)}
                          className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 rounded-lg transition cursor-pointer"
                          title="Edit inline"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        {/* Delete click */}
                        <button
                          onClick={() => handleDeleteTodo(todo.id)}
                          className="p-2 text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>

        {/* AI CHATBOT PANEL (Docked right panel) */}
        <div
          className={`flex-shrink-0 bg-white dark:bg-[#16161a] border-l border-[#e5e5e7] dark:border-[#27272a] flex flex-col transition-all duration-300 ease-in-out h-full overflow-hidden ${
            isChatOpen
              ? "w-full md:w-[400px] opacity-100"
              : "w-0 opacity-0 border-l-0 pointer-events-none"
          }`}
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-neutral-50 dark:bg-neutral-900/50 border-b border-[#e5e5e7] dark:border-[#27272a] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#4f46e5]/10 dark:bg-[#818cf8]/10 flex items-center justify-center text-[#4f46e5] dark:text-[#818cf8]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-tight">
                  AI Assistant
                </span>
                <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono">
                  Powered by Just Do It AI
                </span>
              </div>
            </div>

            {/* Close button */}
            <button
              onClick={() => setIsChatOpen(false)}
              className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages list */}
          <div className="flex-grow p-4 overflow-y-auto space-y-4 flex flex-col">
            {chatMessages.map((msg, index) => (
              <div
                key={index}
                className={`flex items-start gap-2.5 max-w-[85%] ${
                  msg.sender === "user" ? "self-end" : "self-start"
                }`}
              >
                {msg.sender === "bot" && (
                  <div className="w-7 h-7 rounded-lg bg-[#4f46e5]/10 dark:bg-[#818cf8]/10 flex items-center justify-center text-[#4f46e5] dark:text-[#818cf8] flex-shrink-0 mt-0.5">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={`rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    msg.sender === "user"
                      ? "rounded-tr-none bg-[#4f46e5] text-white dark:bg-[#818cf8] dark:text-neutral-950 shadow-md"
                      : "rounded-tl-none bg-neutral-100 dark:bg-neutral-900 text-[#1c1c1e] dark:text-neutral-200 border border-neutral-200/50 dark:border-neutral-800"
                  }`}
                >
                  <div className="whitespace-pre-line">{msg.text}</div>
                  <div
                    className={`text-[9px] font-mono mt-1.5 opacity-60 ${
                      msg.sender === "user"
                        ? "text-right text-white/80 dark:text-neutral-950/80"
                        : "text-left"
                    }`}
                  >
                    {msg.time}
                  </div>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-start gap-2.5 max-w-[85%] self-start">
                <div className="w-7 h-7 rounded-lg bg-[#4f46e5]/10 dark:bg-[#818cf8]/10 flex items-center justify-center text-[#4f46e5] dark:text-[#818cf8] flex-shrink-0 mt-0.5">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                </div>
                <div className="self-start bg-neutral-100 dark:bg-neutral-900 text-neutral-400 rounded-2xl rounded-tl-none px-4 py-3 text-[10px] font-mono flex items-center gap-1 border border-neutral-200/50 dark:border-neutral-800">
                  <span className="animate-pulse">Assistant is typing</span>
                  <span className="animate-ping text-[#4f46e5] dark:text-[#818cf8]">
                    ...
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Quick-prompt Chips */}
          <div className="p-3 bg-neutral-50/50 dark:bg-neutral-900/20 border-t border-neutral-100 dark:border-neutral-900">
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none py-0.5">
              <button
                onClick={() => handleSendChatMessage("Summarize my tasks")}
                className="flex-shrink-0 text-[10px] font-semibold bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 px-3 py-1.5 rounded-full text-neutral-600 dark:text-neutral-400 text-left transition cursor-pointer"
              >
                Summarize my tasks
              </button>
              <button
                onClick={() => handleSendChatMessage("What's overdue?")}
                className="flex-shrink-0 text-[10px] font-semibold bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 px-3 py-1.5 rounded-full text-neutral-600 dark:text-neutral-400 text-left transition cursor-pointer"
              >
                What's overdue?
              </button>
              <button
                onClick={() => handleSendChatMessage("Suggest priority")}
                className="flex-shrink-0 text-[10px] font-semibold bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 px-3 py-1.5 rounded-full text-neutral-600 dark:text-neutral-400 text-left transition cursor-pointer"
              >
                Suggest priority
              </button>
            </div>
          </div>

          {/* Chat input form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChatMessage(chatInput);
            }}
            className="p-4 border-t border-[#e5e5e7] dark:border-[#27272a] bg-neutral-50/50 dark:bg-neutral-900/10 flex flex-col gap-2 relative"
          >
            <div className="relative flex items-center bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl px-4 py-3 shadow-inner w-full">
              <textarea
                placeholder="Ask me anything..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (chatInput.trim()) {
                      handleSendChatMessage(chatInput);
                    }
                  }
                }}
                rows={2}
                className="flex-grow bg-transparent border-none resize-none text-xs focus:outline-none text-[#1c1c1e] dark:text-neutral-200 pr-16 font-sans leading-relaxed w-full"
              />

              {/* Actions inside text box */}
              <div className="absolute bottom-2 right-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setChatMessages((prev) => [
                      ...prev,
                      {
                        sender: "bot",
                        text: "Here's what you can ask me:\n- 'Summarize my tasks' - get a quick breakdown\n- 'What's overdue?' - find critical tasks\n- 'Suggest priority' - automatic priority tips",
                        time: new Date().toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                      },
                    ]);
                  }}
                  className="w-6 h-6 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 flex items-center justify-center text-xs font-mono font-bold transition cursor-pointer"
                  title="Help Tips"
                >
                  ?
                </button>
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition ${
                    chatInput.trim()
                      ? "bg-[#4f46e5] dark:bg-[#818cf8] hover:bg-[#4338ca] dark:hover:bg-[#9fa8f9] text-white dark:text-neutral-950 cursor-pointer"
                      : "bg-neutral-100 dark:bg-neutral-800 text-[#a3a3a3] cursor-not-allowed"
                  }`}
                >
                  <Send className="h-3 w-3" />
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* --- ADD TASK MODAL --- */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0c0c0e]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl w-full max-w-[440px] p-6 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-[#e5e5e7] dark:border-[#27272a]">
              <h3 className="font-bold text-lg">Add New Task</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddTask} className="space-y-4">
              {/* Task Text */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={255}
                  placeholder="e.g. Design app screens"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-neutral-400 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Priority */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                    Priority
                  </label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) =>
                      setNewTaskPriority(
                        e.target.value as "high" | "medium" | "low",
                      )
                    }
                    className="w-full px-3 py-2.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none text-sm"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                {/* Tag */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                    Tag
                  </label>
                  <select
                    value={newTaskTag}
                    onChange={(e) => setNewTaskTag(e.target.value)}
                    className="w-full px-3 py-2.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none text-sm"
                  >
                    {tags.map((t) => (
                      <option key={t.label} value={t.label}>
                        {t.label}
                      </option>
                    ))}
                    <option value="">Untagged</option>
                  </select>
                </div>
              </div>

              {/* Due Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                  Due Date
                </label>
                <input
                  type="date"
                  required
                  value={newTaskDueDate}
                  onChange={(e) => setNewTaskDueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none text-sm"
                />
              </div>

              {/* Buttons */}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 rounded-xl text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 cursor-pointer bg-primary-light hover:bg-[#4338ca] dark:bg-[#818cf8] text-white rounded-xl text-sm transition font-medium"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- TAGS MANAGER MODAL --- */}
      {isTagManagerOpen && (
        <div className="fixed inset-0 z-50 bg-[#0c0c0e]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl w-full max-w-[440px] p-6 space-y-6 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-4 border-b border-[#e5e5e7] dark:border-[#27272a]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary-light/10 dark:bg-[#818cf8]/10 flex items-center justify-center text-[#4f46e5] dark:text-[#818cf8]">
                  <Tag className="h-4.5 w-4.5" />
                </div>
                <h3 className="font-bold text-lg text-neutral-900 dark:text-neutral-50 font-sans">
                  Manage Tags
                </h3>
              </div>
              <button
                onClick={() => setIsTagManagerOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* List of Existing Tags (Comes First) */}
            <div className="space-y-2.5 max-h-65 overflow-y-auto pr-1 scrollbar-none">
              {tags.map((t) => (
                <div
                  key={t.label}
                  className="flex items-center justify-between p-3.5 bg-neutral-50/50 dark:bg-[#16161a]/30 border border-neutral-200/50 dark:border-neutral-800/80 rounded-xl group hover:bg-neutral-100/50 dark:hover:bg-neutral-900/40 transition duration-150"
                >
                  <div className="flex items-center gap-3 grow min-w-0">
                    {/* Concentric Circle dot */}
                    <div
                      className="relative w-5.5 h-5.5 rounded-full border flex items-center justify-center flex-shrink-0 cursor-pointer hover:scale-110 active:scale-95 transition-transform"
                      style={{ borderColor: `${t.color}50` }}
                      title="Click to change tag color"
                    >
                      <div
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                      ></div>
                      <input
                        type="color"
                        value={t.color}
                        onChange={(e) =>
                          handleRecolorTag(t.label, e.target.value)
                        }
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </div>

                    {/* Tag Label or rename field */}
                    {tagRenameLabel === t.label ? (
                      <input
                        type="text"
                        value={tagRenameValue}
                        maxLength={30}
                        onChange={(e) => setTagRenameValue(e.target.value)}
                        onBlur={() => handleRenameTag(t.label)}
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleRenameTag(t.label)
                        }
                        autoFocus
                        className="bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 px-2 py-0.5 rounded-lg text-xs font-semibold focus:outline-none w-full text-neutral-900 dark:text-white"
                      />
                    ) : (
                      <span
                        onClick={() => {
                          setTagRenameLabel(t.label);
                          setTagRenameValue(t.label);
                        }}
                        className="text-sm font-semibold text-neutral-800 dark:text-white hover:underline cursor-pointer truncate"
                        title="Click to rename"
                      >
                        {t.label}
                      </span>
                    )}
                  </div>

                  {/* Task count and Hover actions */}
                  <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                    <span className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
                      <span className="font-bold text-neutral-700 dark:text-neutral-300">
                        {tagCounts[t.label] || 0}
                      </span>{" "}
                      {(tagCounts[t.label] || 0) === 1 ? "task" : "tasks"}
                    </span>

                    {/* Actions, visible on hover */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition duration-150">
                      <button
                        onClick={() => {
                          setTagRenameLabel(t.label);
                          setTagRenameValue(t.label);
                        }}
                        className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition cursor-pointer"
                        title="Rename tag"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteTag(t.label)}
                        className="p-1 text-neutral-400 hover:text-red-500 dark:hover:text-red-400 transition cursor-pointer"
                        title="Delete tag"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Create Tag Section (NEW TAG) */}
            <div className="space-y-3 pt-4 border-t border-[#e5e5e7] dark:border-[#27272a]">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                NEW TAG
              </span>

              <form onSubmit={handleCreateTag} className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <input
                    type="text"
                    required
                    maxLength={30}
                    placeholder="Tag name..."
                    value={newTagLabel}
                    onChange={(e) => setNewTagLabel(e.target.value)}
                    className="flex-grow px-4 py-2.5 bg-neutral-50 dark:bg-[#0f0f11]/50 border border-neutral-200/50 dark:border-neutral-800 rounded-xl text-xs focus:outline-none focus:border-neutral-400 dark:focus:border-neutral-600 text-neutral-800 dark:text-neutral-200"
                  />
                  <button
                    type="submit"
                    aria-label="Add tag"
                    className="w-9 h-9 flex-shrink-0 bg-[#4f46e5] dark:bg-[#818cf8] hover:bg-[#4338ca] dark:hover:bg-[#9fa8f9] text-white dark:text-neutral-950 rounded-full flex items-center justify-center transition cursor-pointer shadow-md hover:scale-105 active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Color swatches */}
                <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="flex items-center gap-1 font-mono uppercase tracking-wider text-[10px] text-neutral-400 dark:text-neutral-500">
                    <Palette className="h-3.5 w-3.5 text-neutral-400" />
                    Color
                  </span>
                  <div className="flex items-center gap-2.5 overflow-x-auto py-3 px-1.5">
                    {PRESET_COLORS.map((c) => {
                      const isSelected = newTagColor === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewTagColor(c)}
                          className={`w-5 h-5 rounded-full transition-all duration-150 cursor-pointer flex-shrink-0 ${
                            isSelected
                              ? "ring-2 ring-neutral-400 dark:ring-white ring-offset-2 dark:ring-offset-[#16161a] scale-110"
                              : "hover:scale-105"
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      );
                    })}
                    {/* Custom color picker */}
                    <div className="relative w-5 h-5 rounded-full overflow-hidden border border-neutral-300 dark:border-neutral-700 flex items-center justify-center cursor-pointer bg-neutral-100 hover:scale-105 transition flex-shrink-0">
                      <input
                        type="color"
                        value={newTagColor}
                        onChange={(e) => setNewTagColor(e.target.value)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        title="Custom Color"
                      />
                      <span className="text-[10px] text-neutral-400 font-bold dark:text-neutral-500">
                        +
                      </span>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
