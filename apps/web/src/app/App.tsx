import { Link, Navigate, Route, Routes } from "react-router-dom";
import { RoleLayout } from "../layouts/RoleLayout";
import { ChangePassword, ForgotPassword, ResetPassword, SignIn, SignUp } from "../features/auth/SignIn";
import { LearnerDashboard, LearnerProgress } from "../features/learner/Dashboard";
import { LearnerQuests } from "../features/learner/Quests";
import { LearnerAchievements } from "../features/learner/Achievements";
import { LearnerChallenges } from "../features/learner/Challenges";
import { TeacherChallenges } from "../features/teacher/Challenges";
import { LearnerSubject, LearnerSubjects } from "../features/learner/Subjects";
import { LessonPlayer } from "../features/lessons/LessonPlayer";
import { LearnerReportPage, TeacherDashboard } from "../features/teacher/Dashboard";
import { ClassReports } from "../features/teacher/ClassReports";
import { ParentDashboard } from "../features/parent/Dashboard";
import { AdminCurriculum } from "../features/admin/Curriculum";
import { AdminContentApproval } from "../features/admin/ContentApproval";
import { AdminSchools } from "../features/admin/Schools";
import { AdminUsers } from "../features/admin/Users";
import { ContentReports } from "../features/admin/ContentReports";
import { AdminMediaLibrary } from "../features/admin/MediaLibrary";
import { Notifications } from "../features/notifications/Notifications";
import { ComingSoon } from "../components/ui";
import { PublicLayout } from "../layouts/PublicLayout";
import { Home } from "../features/public/Home";
import { About } from "../features/public/About";
import { Contact } from "../features/public/Contact";

const NotFound = () => (
  <p className="p-8">
    Page not found.{" "}
    <Link className="underline" to="/home">
      Go home
    </Link>
  </p>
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
      {/* Public pages: usable without signing in. */}
      <Route element={<PublicLayout />}>
        <Route path="/home" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/auth/sign-in" element={<SignIn />} />
        <Route path="/auth/register" element={<SignUp />} />
        <Route path="/auth/change-password" element={<ChangePassword />} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route
        path="/learner"
        element={
          <RoleLayout
            role="LEARNER"
            links={[
              ["/learner/dashboard", "Dashboard"],
              ["/learner/subjects", "Subjects"],
              ["/learner/progress", "Progress"],
              ["/learner/quests", "Quests"],
              ["/learner/achievements", "Achievements"],
              ["/learner/challenges", "Challenges"],
              ["/learner/notifications", "Notifications"],
            ]}
          />
        }
      >
        <Route path="dashboard" element={<LearnerDashboard />} />
        <Route path="lessons/:id" element={<LessonPlayer />} />
        <Route path="subjects" element={<LearnerSubjects />} />
        <Route path="subjects/:areaId" element={<LearnerSubject />} />
        <Route path="progress" element={<LearnerProgress />} />
        <Route path="quests" element={<LearnerQuests />} />
        <Route path="achievements" element={<LearnerAchievements />} />
        <Route path="challenges" element={<LearnerChallenges />} />
        <Route path="notifications" element={<Notifications />} />
        {stubs([
          ["subjects", "Subjects", "JQ-702", "Frontend"],
          ["practice", "Practice", "JQ-310", "Curriculum"],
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
              ["/teacher/challenges", "Challenges"],
              ["/teacher/notifications", "Notifications"],
            ]}
          />
        }
      >
        <Route path="dashboard" element={<TeacherDashboard />} />
        <Route path="learners/:learnerId" element={<LearnerReportPage base="/teacher/learners" />} />
        <Route path="reports" element={<ClassReports />} />
        <Route path="challenges" element={<TeacherChallenges />} />
        <Route path="notifications" element={<Notifications />} />
        {stubs([
          ["classrooms", "Classroom management", "JQ-701", "Backend"],
          ["assignments", "Assignments", "JQ-703", "Backend"],
          ["assessments", "Reviewed assessments", "JQ-408", "Curriculum"],
        ])}
      </Route>

      <Route
        path="/parent"
        element={
          <RoleLayout
            role="PARENT"
            links={[
              ["/parent/dashboard", "My children"],
              ["/parent/notifications", "Notifications"],
            ]}
          />
        }
      >
        <Route path="dashboard" element={<ParentDashboard />} />
        <Route path="notifications" element={<Notifications />} />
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
              ["/admin/content", "Content approval"],
              ["/admin/media", "Media library"],
              ["/admin/users", "Users"],
              ["/admin/notifications", "Notifications"],
              ["/admin/reports", "Reports"],
              ["/admin/ai-management", "AI"],
              ["/admin/analytics", "Analytics"],
            ]}
          />
        }
      >
        <Route path="dashboard" element={<AdminCurriculum />} />
        <Route path="curriculum" element={<AdminCurriculum />} />
        <Route path="content" element={<AdminContentApproval />} />
        <Route path="media" element={<AdminMediaLibrary />} />
        <Route path="schools" element={<AdminSchools />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="reports" element={<ContentReports />} />
        {stubs([
          ["ai-management", "AI management", "JQ-609", "AI & Gamification"],
          ["analytics", "Analytics", "JQ-707", "QA & DevOps"],
        ])}
      </Route>
    </Routes>
  );
}
