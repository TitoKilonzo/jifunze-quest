import { Link, Navigate, Route, Routes } from "react-router-dom";
import { RoleLayout } from "../layouts/RoleLayout";
import { SignIn } from "../features/auth/SignIn";
import { LearnerDashboard, LearnerProgress } from "../features/learner/Dashboard";
import { LessonPlayer } from "../features/lessons/LessonPlayer";
import { LearnerReportPage, TeacherDashboard } from "../features/teacher/Dashboard";
import { ParentDashboard } from "../features/parent/Dashboard";
import { AdminCurriculum } from "../features/admin/Curriculum";
import { ComingSoon } from "../components/ui";

const Home = () => (
  <main className="text-center">
    <div className="border-b-4 border-racing bg-glacier px-6 pt-20 pb-14">
      <h1 className="text-5xl font-bold">
        Jifunze <span className="rounded-xl bg-racing px-3 text-white">Quest</span>
      </h1>
      <p className="mt-4 text-xl font-semibold">Learn. Play. Discover. Grow.</p>
    </div>
    <Link className="btn mt-10" to="/auth/sign-in">
      Sign in
    </Link>
  </main>
);

/** [path, title, ticket, owner]: starting points for the team. */
type Stub = [string, string, string, string];
const stubs = (list: Stub[]) =>
  list.map(([path, title, ticket, owner]) => (
    <Route key={path} path={path} element={<ComingSoon title={title} ticket={ticket} owner={owner} />} />
  ));

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route path="/home" element={<Home />} />
      {stubs([
        ["/about", "About", "JQ-709", "Frontend"],
        ["/contact", "Contact", "JQ-709", "Frontend"],
        ["/auth/register", "Register", "JQ-105", "Backend"],
        ["/auth/forgot-password", "Forgot password", "JQ-106", "Backend"],
      ])}
      <Route path="/auth/sign-in" element={<SignIn />} />

      <Route
        path="/learner"
        element={
          <RoleLayout
            role="LEARNER"
            links={[
              ["/learner/dashboard", "Dashboard"],
              ["/learner/progress", "Progress"],
              ["/learner/quests", "Quests"],
            ]}
          />
        }
      >
        <Route path="dashboard" element={<LearnerDashboard />} />
        <Route path="lessons/:id" element={<LessonPlayer />} />
        <Route path="progress" element={<LearnerProgress />} />
        {stubs([
          ["subjects", "Subjects", "JQ-702", "Frontend"],
          ["quests", "Quests", "JQ-505", "AI & Gamification"],
          ["practice", "Practice", "JQ-310", "Curriculum"],
          ["achievements", "Achievements", "JQ-506", "AI & Gamification"],
        ])}
      </Route>

      <Route
        path="/teacher"
        element={
          <RoleLayout
            role="TEACHER"
            links={[
              ["/teacher/dashboard", "Classrooms"],
              ["/teacher/assignments", "Assignments"],
              ["/teacher/reports", "Reports"],
            ]}
          />
        }
      >
        <Route path="dashboard" element={<TeacherDashboard />} />
        <Route path="learners/:learnerId" element={<LearnerReportPage base="/teacher/learners" />} />
        {stubs([
          ["classrooms", "Classroom management", "JQ-701", "Backend"],
          ["assignments", "Assignments", "JQ-703", "Backend"],
          ["assessments", "Reviewed assessments", "JQ-408", "Curriculum"],
          ["reports", "Class reports", "JQ-704", "Frontend"],
        ])}
      </Route>

      <Route path="/parent" element={<RoleLayout role="PARENT" links={[["/parent/dashboard", "My children"]]} />}>
        <Route path="dashboard" element={<ParentDashboard />} />
        <Route path="children" element={<ParentDashboard />} />
        <Route path="children/:learnerId" element={<LearnerReportPage base="/parent/children" />} />
      </Route>

      <Route
        path="/admin"
        element={
          <RoleLayout
            role="ADMIN"
            links={[
              ["/admin/curriculum", "Curriculum"],
              ["/admin/users", "Users"],
              ["/admin/ai-management", "AI"],
              ["/admin/analytics", "Analytics"],
            ]}
          />
        }
      >
        <Route path="dashboard" element={<AdminCurriculum />} />
        <Route path="curriculum" element={<AdminCurriculum />} />
        {stubs([
          ["content", "Content approval", "JQ-208", "Curriculum"],
          ["users", "Users", "JQ-108", "Backend"],
          ["schools", "Schools", "JQ-701", "Backend"],
          ["ai-management", "AI management", "JQ-609", "AI & Gamification"],
          ["analytics", "Analytics", "JQ-707", "QA & DevOps"],
        ])}
      </Route>
      <Route
        path="*"
        element={
          <p className="p-8">
            Page not found.{" "}
            <Link className="underline" to="/home">
              Go home
            </Link>
          </p>
        }
      />
    </Routes>
  );
}
