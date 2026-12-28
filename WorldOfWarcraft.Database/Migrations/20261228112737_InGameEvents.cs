using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace WorldOfWarcraft.Database.Migrations
{
    /// <inheritdoc />
    public partial class InGameEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Event_Alignment",
                table: "Events");

            migrationBuilder.DropIndex(
                name: "IX_Events_IdAlignments",
                table: "Events");

            migrationBuilder.DropIndex(
                name: "IX_EventParticipants_IdEvent",
                table: "EventParticipants");

            migrationBuilder.DropColumn(
                name: "IdAlignments",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "Location",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "Picture",
                table: "Events");

            migrationBuilder.RenameColumn(
                name: "Places",
                table: "Events",
                newName: "TankPlaces");

            migrationBuilder.RenameColumn(
                name: "MinimumLevel",
                table: "Events",
                newName: "IdGuild");

            migrationBuilder.RenameColumn(
                name: "EventGuild",
                table: "Events",
                newName: "GuildOnly");

            migrationBuilder.AlterColumn<string>(
                name: "Entitled",
                table: "Events",
                type: "nvarchar(80)",
                maxLength: 80,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(50)",
                oldMaxLength: 50);

            migrationBuilder.AlterColumn<string>(
                name: "Description",
                table: "Events",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AddColumn<int>(
                name: "DpsPlaces",
                table: "Events",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "HealPlaces",
                table: "Events",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "Kind",
                table: "Events",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "MinimumIlvl",
                table: "Events",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<byte[]>(
                name: "RowVersion",
                table: "Events",
                type: "rowversion",
                rowVersion: true,
                nullable: true);

            migrationBuilder.AlterColumn<int>(
                name: "IdStatus",
                table: "EventParticipants",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.AddColumn<int>(
                name: "IdDirection",
                table: "EventParticipants",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_Events_DateHourBegin",
                table: "Events",
                column: "DateHourBegin");

            migrationBuilder.CreateIndex(
                name: "IX_Events_IdGuild",
                table: "Events",
                column: "IdGuild");

            migrationBuilder.CreateIndex(
                name: "IX_EventParticipants_IdDirection",
                table: "EventParticipants",
                column: "IdDirection");

            migrationBuilder.CreateIndex(
                name: "IX_EventParticipants_IdEvent_IdCharacters",
                table: "EventParticipants",
                columns: new[] { "IdEvent", "IdCharacters" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_EventParticipant_Direction",
                table: "EventParticipants",
                column: "IdDirection",
                principalTable: "Directions",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Event_Guild",
                table: "Events",
                column: "IdGuild",
                principalTable: "Guilds",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_EventParticipant_Direction",
                table: "EventParticipants");

            migrationBuilder.DropForeignKey(
                name: "FK_Event_Guild",
                table: "Events");

            migrationBuilder.DropIndex(
                name: "IX_Events_DateHourBegin",
                table: "Events");

            migrationBuilder.DropIndex(
                name: "IX_Events_IdGuild",
                table: "Events");

            migrationBuilder.DropIndex(
                name: "IX_EventParticipants_IdDirection",
                table: "EventParticipants");

            migrationBuilder.DropIndex(
                name: "IX_EventParticipants_IdEvent_IdCharacters",
                table: "EventParticipants");

            migrationBuilder.DropColumn(
                name: "DpsPlaces",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "HealPlaces",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "Kind",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "MinimumIlvl",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "RowVersion",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "IdDirection",
                table: "EventParticipants");

            migrationBuilder.RenameColumn(
                name: "TankPlaces",
                table: "Events",
                newName: "Places");

            migrationBuilder.RenameColumn(
                name: "IdGuild",
                table: "Events",
                newName: "MinimumLevel");

            migrationBuilder.RenameColumn(
                name: "GuildOnly",
                table: "Events",
                newName: "EventGuild");

            migrationBuilder.AlterColumn<string>(
                name: "Entitled",
                table: "Events",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(80)",
                oldMaxLength: 80);

            migrationBuilder.AlterColumn<string>(
                name: "Description",
                table: "Events",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(2000)",
                oldMaxLength: 2000);

            migrationBuilder.AddColumn<int>(
                name: "IdAlignments",
                table: "Events",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Location",
                table: "Events",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Picture",
                table: "Events",
                type: "text",
                nullable: false,
                defaultValue: "http://icon-icons.com/icons2/632/PNG/512/event-planner_icon-icons.com_58034.png");

            migrationBuilder.AlterColumn<int>(
                name: "IdStatus",
                table: "EventParticipants",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.CreateIndex(
                name: "IX_Events_IdAlignments",
                table: "Events",
                column: "IdAlignments");

            migrationBuilder.CreateIndex(
                name: "IX_EventParticipants_IdEvent",
                table: "EventParticipants",
                column: "IdEvent");

            migrationBuilder.AddForeignKey(
                name: "FK_Event_Alignment",
                table: "Events",
                column: "IdAlignments",
                principalTable: "Alignments",
                principalColumn: "Id");
        }
    }
}
