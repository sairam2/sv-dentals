import { DoctorProfile } from "../../components/doctor-profile";
import { doctors } from "../../content";

export default function ManojKumarProfile() {
  return <DoctorProfile doctor={doctors[0]} />;
}
