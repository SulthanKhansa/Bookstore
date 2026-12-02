import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 50, nullable: true })
  name?: string | null;

  @Column({ unique: true, length: 20 })
  username: string;

  @Column()
  password: string;
}
