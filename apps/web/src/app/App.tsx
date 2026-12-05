import { Suspense, lazy } from "react";
import { Link, Navigate, Route, Routes, useParams } from "react-router-dom";
import { ComingSoon, Loading } from "@jq/ui";
import { RoleLayout } from "../layouts/RoleLayout";
import { PublicLayout } from "../layouts/PublicLayout";
import { Home } from "../features/public/Home";
import { About } from "../features/public/About";
import { Contact } from "../features/public/Contact";
import { ChangePassword, ForgotPassword, ResetPassword, SignIn, SignUp } from "../features/auth/SignIn";

const Faq = lazy(() => import("../features/public/Faq").then((m) => ({ default: m.Faq })));
const Privacy = lazy(() => import("../features/public/Privacy").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("../features/public/Terms").then((m) => ({ default: m.Terms })));

const LearnerDashboard = lazy(() =>
  import("../features/learner/Dashboard").then((m) => ({ default: m.LearnerDashboard })),
);
const LearnerProgress = lazy(() =>
  import("../features/learner/Dashboard").then((m) => ({ default: m.LearnerProgress })),
);
const LearnerQuests = lazy(() => import("../features/learner/Quests").then((m) => ({ default: m.LearnerQuests })));
const LearnerAchievements = lazy(() =>
  import("../features/learner/Achievements").then((m) => ({ default: m.LearnerAchievements })),
);
const LearnerChallenges = lazy(() =>
  import("../features/learner/Challenges").then((m) => ({ default: m.LearnerChallenges })),
);
const LearnerAssignments = lazy(() =>
  import("../features/learner/Assignments").then((m) => ({ default: m.LearnerAssignments })),
);
const LearnerLeaderboard = lazy(() =>
  import("../features/learner/Leaderboard").then((m) => ({ default: m.LearnerLeaderboard })),
);
const LearnerSubjects = lazy(() =>
  import("../features/learner/Subjects").then((m) => ({ default: m.LearnerSubjects })),
);
const LearnerSubject = lazy(() => import("../features/learner/Subjects").then((m) => ({ default: m.LearnerSubject })));
const LessonPlayer = lazy(() => import("../features/lessons/LessonPlayer").then((m) => ({ default: m.LessonPlayer })));
const TeacherDashboard = lazy(() =>
  import("../features/teacher/Dashboard").then((m) => ({ default: m.TeacherDashboard })),
);
const LearnerReportPage = lazy(() =>
  import("../features/teacher/Dashboard").then((m) => ({ default: m.LearnerReportPage })),
);
const TeacherAssignments = lazy(() =>
  import("../features/teacher/Assignments").then((m) => ({ default: m.TeacherAssignments })),
);
const TeacherChallenges = lazy(() =>
  import("../features/teacher/Challenges").then((m) => ({ default: m.TeacherChallenges })),
);
const ClassReports = lazy(() => import("../features/teacher/ClassReports").then((m) => ({ default: m.ClassReports })));
const ParentDashboard = lazy(() =>
  import("../features/parent/Dashboard").then((m) => ({ default: m.ParentDashboard })),
);
const AdminCurriculum = lazy(() =>
  import("../features/admin/Curriculum").then((m) => ({ default: m.AdminCurriculum })),
);
const AdminContentApproval = lazy(() =>
  import("../features/admin/ContentApproval").then((m) => ({ default: m.AdminContentApproval })),
);
const AdminSchools = lazy(() => import("../features/admin/Schools").then((m) => ({ default: m.AdminSchools })));
const AdminUsers = lazy(() => import("../features/admin/Users").then((m) => ({ default: m.AdminUsers })));
const AdminAiManagement = lazy(() =>
  import("../features/admin/AiManagement").then((m) => ({ default: m.AdminAiManagement })),
);
const ContentReports = lazy(() =>
  import("../features/admin/ContentReports").then((m) => ({ default: m.ContentReports })),
);
const AdminMediaLibrary = lazy(() =>
  import("../features/admin/MediaLibrary").then((m) => ({ default: m.AdminMediaLibrary })),
);
const Notifications = lazy(() =>
  import("../features/notifications/Notifications").then((m) => ({ default: m.Notifications })),
);
const LearnerWorldPreview = lazy(() =>
  import("../features/design-preview/LearnerWorldPreview").then((m) => ({ default: m.LearnerWorldPreview })),
);

function PlayLessonRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? `/learner/lessons/${id}` : "/learner/subjects"} replace />;
}

const NotFound = () => (
  <p className="p-8">
    Page not found.{" "}
    <Link className="underline" to="/home">
      Go home
    </Link>
  </p>
);

/** [path, title]: starting points for unbuilt routes. */
type Stub = [string, string];
const stubs = (list: Stub[]) =>
  list.map(([path, title]) => <Route key={path} path={path} element={<ComingSoon title={title} />} />);

export function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        {import.meta.env.DEV && (
          <Route path="/design-preview/learner-home" element={<LearnerWorldPreview />} />
        )}
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/play" element={<Navigate to="/learner/subjects" replace />} />
        <Route path="/play/:id" element={<PlayLessonRedirect />} />

        {/* Public pages: usable without signing in. */}
        <Route element={<PublicLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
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
                ["/learner/assignments", "Assignments"],
                ["/learner/progress", "Progress"],
                ["/learner/quests", "Quests"],
                ["/learner/achievements", "Achievements"],
                ["/learner/challenges", "Challenges"],
                ["/learner/leaderboard", "Leaderboard"],
                ["/learner/notifications", "Notifications"],
              ]}
            />
          }
        >
          <Route path="dashboard" element={<LearnerDashboard />} />
          <Route path="lessons/:id" element={<LessonPlayer />} />
          <Route path="subjects" element={<LearnerSubjects />} />
          <Route path="subjects/:areaId" element={<LearnerSubject />} />
          <Route path="assignments" element={<LearnerAssignments />} />
          <Route path="progress" element={<LearnerProgress />} />
          <Route path="quests" element={<LearnerQuests />} />
          <Route path="achievements" element={<LearnerAchievements />} />
          <Route path="challenges" element={<LearnerChallenges />} />
          <Route path="leaderboard" element={<LearnerLeaderboard />} />
          <Route path="notifications" element={<Notifications />} />
          {stubs([["practice", "Practice"]])}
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
          <Route path="assignments" element={<TeacherAssignments />} />
          <Route path="reports" element={<ClassReports />} />
          <Route path="challenges" element={<TeacherChallenges />} />
          <Route path="notifications" element={<Notifications />} />
          {stubs([
            ["classrooms", "Classroom management"],
            ["assessments", "Reviewed assessments"],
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
                ["/admin/ai-management", "AI Management"],
                ["/admin/media", "Media library"],
                ["/admin/schools", "Schools"],
                ["/admin/users", "Users"],
                ["/admin/notifications", "Notifications"],
                ["/admin/reports", "Reports"],
              ]}
            />
          }
        >
          <Route path="dashboard" element={<AdminCurriculum />} />
          <Route path="curriculum" element={<AdminCurriculum />} />
          <Route path="content" element={<AdminContentApproval />} />
          <Route path="ai-management" element={<AdminAiManagement />} />
          <Route path="media" element={<AdminMediaLibrary />} />
          <Route path="schools" element={<AdminSchools />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="reports" element={<ContentReports />} />
          {stubs([["analytics", "Analytics"]])}
        </Route>
      </Routes>
    </Suspense>
  );
}
