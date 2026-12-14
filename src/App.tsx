import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Today } from './screens/Today';
import { Week } from './screens/Week';
import { Students } from './screens/Students';
import { StudentDetail } from './screens/StudentDetail';
import { StudentForm } from './screens/StudentForm';
import { PlaceForm, Places } from './screens/Places';
import { Schedule, ScheduleEntryForm } from './screens/Schedule';
import { OverrideForm } from './screens/OverrideForm';
import { LessonLogForm, LessonLogList } from './screens/LessonLog';
import { More } from './screens/More';
import { Settings } from './screens/Settings';
import { ScrollToTop } from './components/ScrollToTop';
import { RideForm } from './screens/RideForm';
import { SessionForm } from './screens/SessionForm';
import { NoteForm, NotesList } from './screens/Notes';

export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Today />} />
          <Route path="day/:date" element={<Today />} />
          <Route path="week" element={<Week />} />
          <Route path="week/:monday" element={<Week />} />
          <Route path="students" element={<Students />} />
          <Route path="students/new" element={<StudentForm />} />
          <Route path="students/:id" element={<StudentDetail />} />
          <Route path="students/:id/edit" element={<StudentForm />} />
          <Route path="places" element={<Places />} />
          <Route path="places/new" element={<PlaceForm />} />
          <Route path="places/:id/edit" element={<PlaceForm />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="schedule/new" element={<ScheduleEntryForm />} />
          <Route path="schedule/:id/edit" element={<ScheduleEntryForm />} />
          <Route path="change/new" element={<OverrideForm />} />
          <Route path="change/:id/edit" element={<OverrideForm />} />
          <Route path="logs" element={<LessonLogList />} />
          <Route path="logs/new" element={<LessonLogForm />} />
          <Route path="logs/:id/edit" element={<LessonLogForm />} />
          <Route path="rides/new" element={<RideForm />} />
          <Route path="rides/:id/edit" element={<RideForm />} />
          <Route path="sessions/new" element={<SessionForm />} />
          <Route path="sessions/:id/edit" element={<SessionForm />} />
          <Route path="notes" element={<NotesList />} />
          <Route path="notes/new" element={<NoteForm />} />
          <Route path="notes/:id/edit" element={<NoteForm />} />
          <Route path="more" element={<More />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
