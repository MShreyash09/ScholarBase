import { IsUUID } from "class-validator";

export class MergeSubjectBodyDto {
  @IsUUID()
  targetId!: string;
}
