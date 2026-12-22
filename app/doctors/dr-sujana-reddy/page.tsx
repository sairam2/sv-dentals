import type { Metadata } from "next";
import { DoctorProfile } from "../../components/doctor-profile";
import { clinicContent, doctors } from "../../content";

export const metadata: Metadata = {
  title: doctors[1].name,
  description: `${doctors[1].name} — doctor profile at ${clinicContent.name}, ${clinicContent.location}.`,
};

export default function SujanaReddyProfile() {
  return <DoctorProfile doctor={doctors[1]} />;
}
