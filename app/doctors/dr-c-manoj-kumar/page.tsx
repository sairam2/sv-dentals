import type { Metadata } from "next";
import { DoctorProfile } from "../../components/doctor-profile";
import { clinicContent, doctors } from "../../content";

export const metadata: Metadata = {
  title: doctors[0].name,
  description: `${doctors[0].name} — doctor profile at ${clinicContent.name}, ${clinicContent.location}.`,
};

export default function ManojKumarProfile() {
  return <DoctorProfile doctor={doctors[0]} />;
}
