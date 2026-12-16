export type Instructor = {
  id: string; name: string; role: string; bio: string; photo_url: string | null;
  stack: string[]; teaches: string; sort_order: number;
};
export type Segment = {
  id: string; title: string; description: string; starts_at: string | null; duration: string;
  tags: string[]; prerequisites: string; tools: string[]; outcomes: string; sort_order: number;
};
export type Notice = {
  id: string; title: string; body: string; priority: 'URGENT' | 'SCHEDULE' | 'GENERAL';
  featured_on_home: boolean; created_at: string;
};
export type Resource = {
  id: string; title: string; description: string; session: string;
  kind: 'pdf' | 'jpg' | 'drive' | 'url' | 'video'; url: string | null; file_path: string | null;
  sort_order: number; created_at: string;
};
export type Student = {
  id: string; user_id: string; student_code: string; full_name: string; phone: string; email: string;
  grade: string; institution: string; address: string; experience: string; preferred_field: string | null;
  photo_path: string | null; consent: boolean; verified_at: string | null; created_at: string;
  ambassador_id: string | null;
};
export type AdminRole = 'admin' | 'super_admin' | null;

export type Ambassador = {
  id: string; user_id: string; amb_code: string; full_name: string; institution: string;
  department: string; phone: string; email: string; photo_path: string | null; bio: string;
  status: 'pending' | 'approved' | 'suspended'; consent: boolean; created_at: string;
  updated_at: string; approved_at: string | null;
};
export type PublicAmbassador = {
  id: string; full_name: string; institution: string; photo_path: string | null;
  amb_code: string; students_count: number; created_at: string;
};
export type AmbassadorMessage = {
  id: string; kind: 'task' | 'notice'; title: string; body: string; due_at: string | null;
  audience: 'all' | 'selected'; read_at: string | null; created_at: string;
};
export type AmbassadorStudentMessage = {
  id: string; ambassador_id: string; student_id: string; kind: 'notice' | 'resource';
  title: string; body: string; url: string | null; created_at: string;
};

export type Invite = {
  id: string; kind: 'student' | 'ambassador'; email: string; full_name: string; phone: string; institution: string;
  department: string; grade: string | null; address: string; experience: string | null; preferred_field: string | null;
  amb_code: string | null; user_id: string | null; status: 'invited' | 'activated';
  instructions_sent_at: string | null; created_at: string; activated_at: string | null;
};
