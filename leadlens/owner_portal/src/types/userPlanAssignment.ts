export interface AssignedPlanItem {
  plan_id: number;
  name: string;
}

export interface UserPlanAssignmentItem {
  id: number;
  full_name: string;
  email: string;
  role: string;
  designation_id?: number | null;
  designation_title?: string | null;
  plan_id?: number | null;
  plan_name?: string | null;
  assigned_plans: AssignedPlanItem[];
}

export interface UserPlanAssignmentPaginatedResponse {
  total_users: number;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  users: UserPlanAssignmentItem[];
}

export const MOCK_USER_PLAN_ASSIGNMENTS: UserPlanAssignmentPaginatedResponse = {
  total_users: 5,
  total: 5,
  page: 1,
  page_size: 10,
  total_pages: 1,
  users: [
    {
      id: 5,
      full_name: "Amit More",
      email: "amit.more@acmeagro.com",
      role: "employee",
      designation_id: 5,
      designation_title: "Telecaller",
      plan_id: null,
      plan_name: null,
      assigned_plans: [],
    },
    {
      id: 4,
      full_name: "Pooja Kulkarni",
      email: "pooja.kulkarni@acmeagro.com",
      role: "employee",
      designation_id: 4,
      designation_title: "Sales Executive",
      plan_id: 4,
      plan_name: "Connect",
      assigned_plans: [
        {
          plan_id: 4,
          name: "Connect",
        },
      ],
    },
    {
      id: 3,
      full_name: "Neha Deshmukh",
      email: "neha.deshmukh@acmeagro.com",
      role: "employee",
      designation_id: 3,
      designation_title: "Team Lead",
      plan_id: 4,
      plan_name: "Connect",
      assigned_plans: [
        {
          plan_id: 4,
          name: "Connect",
        },
      ],
    },
    {
      id: 2,
      full_name: "Rohit Shinde",
      email: "rohit.shinde@acmeagro.com",
      role: "employee",
      designation_id: 2,
      designation_title: "Sales Manager",
      plan_id: 4,
      plan_name: "Connect",
      assigned_plans: [
        {
          plan_id: 4,
          name: "Connect",
        },
        {
          plan_id: 5,
          name: "Whatsapp",
        },
      ],
    },
    {
      id: 1,
      full_name: "Ayush Gawali",
      email: "ayushgawali11@gmail.com",
      role: "super_admin",
      designation_id: 1,
      designation_title: "Super Admin",
      plan_id: null,
      plan_name: null,
      assigned_plans: [],
    },
  ],
};
