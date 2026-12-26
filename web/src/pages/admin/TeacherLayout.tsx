import { AdminLayout } from './AdminLayout'
import { ScopeProvider, TEACHER_SCOPE } from './scope'

/** O'qituvchi studiyasi: admin kontent sahifalari, lekin faqat o'z kurslari doirasida (/api/teach) */
export function TeacherLayout() {
  return (
    <ScopeProvider value={TEACHER_SCOPE}>
      <AdminLayout />
    </ScopeProvider>
  )
}
